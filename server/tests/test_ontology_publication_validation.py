"""发布只接受本次固定输入的执行结果；失败不改变历史版本。"""

from __future__ import annotations

import warnings
from collections.abc import Iterator
from unittest.mock import Mock

import pytest
from app.api.errors import install_error_handler
from app.api.v1.deps import ontology_documents, semantic_backend
from app.api.v1.ontologies import router as ontology_router
from app.api.v1.validation import router as validation_router
from app.core.db import Base, get_session
from app.core.error_codes import ErrorCode
from app.core.errors import KGError
from app.domain.iri_service import register_namespace
from app.domain.ontology_service import create_ontology, publish_ontology
from app.domain.ontology_validation_context import working_context
from app.domain.status_service import publish_resource
from app.domain.template_service import create_template
from app.domain.type_service import create_entity_type
from app.domain.validation_service import run_ontology_validation
from app.models.domain import (
    Ontology,
    OntologyResourceRef,
    OntologyRevision,
    OntologyRuleRef,
)
from app.models.enums import ResourceKind, ResourceStatus, ValidationState
from app.models.governance import Rule
from app.models.resource import (
    DatatypePropDetail,
    ModelResource,
    ObjectPropDetail,
    ResourceParent,
    ResourceRef,
)
from app.models.validation import ValidationReport, ValidationResult
from app.schemas.ontology import OntologyCreate, OntologyExportFormat
from app.schemas.template import TemplateCreate, TemplateResource
from app.schemas.type import EntityTypeCreate
from app.schemas.validation import OntologyValidationTarget
from app.semantics.backend import SemanticBackend
from app.semantics.backend import ValidationReport as SemanticValidationReport
from app.semantics.ontology_documents import OntologyRdfMetadata, OntologyRdfResource
from app.semantics.rdflib_backend import RdflibBackend
from app.semantics.rdflib_documents import RdflibOntologyDocuments
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, delete, func, inspect, select
from sqlalchemy.exc import SAWarning
from sqlalchemy.orm import Session

from conftest import envelope


@pytest.fixture()
def session(tmp_path) -> Iterator[Session]:
    engine = create_engine(f"sqlite:///{tmp_path}/publication.db")
    Base.metadata.create_all(engine)
    with Session(engine, expire_on_commit=False) as session:
        yield session
    engine.dispose()


@pytest.mark.parametrize(
    "owned_child,explicit_child", [(False, False), (True, False), (True, True)]
)
def test_final_owned_pin_excludes_dependencies_of_provisional_version(
    session: Session,
    owned_child: bool,
    explicit_child: bool,
) -> None:
    ns = register_namespace(session, "residue", "https://example.org/residue/")
    onto = create_ontology(
        session,
        OntologyCreate(
            name="Residue", iri="urn:residue", label_i18n={"zh-CN": "依赖闭包"}
        ),
    )

    def resource(name: str, kind: ResourceKind) -> ModelResource:
        item = ModelResource(
            name=name,
            iri=ns.iri + name,
            namespace_id=ns.id,
            kind=kind,
            label_i18n={"zh-CN": name},
        )
        session.add(item)
        session.flush()
        return item

    old = resource("OldParent", ResourceKind.ENTITY)
    new = resource("NewParent", ResourceKind.ENTITY)
    assoc = resource("Association", ResourceKind.ASSOC)
    child = (
        resource("Association.value", ResourceKind.DATATYPE_PROP)
        if owned_child
        else None
    )
    owner = resource("ownedRelation", ResourceKind.OBJECT_PROP)
    root = resource("rootRelation", ResourceKind.OBJECT_PROP)
    session.add_all(
        [
            ResourceParent(child_id=assoc.id, parent_id=old.id),
            ResourceRef(source_id=owner.id, target_id=old.id, role="relation_domain"),
            ResourceRef(source_id=owner.id, target_id=assoc.id, role="relation_range"),
            ResourceRef(source_id=owner.id, target_id=assoc.id, role="assoc_resource"),
            ObjectPropDetail(resource_id=owner.id),
            ResourceRef(source_id=root.id, target_id=assoc.id, role="relation_domain"),
            ResourceRef(source_id=root.id, target_id=old.id, role="relation_range"),
            ResourceRef(source_id=root.id, target_id=owner.id, role="inverse_of"),
            ObjectPropDetail(resource_id=root.id),
        ]
    )
    if child is not None:
        session.add_all(
            [
                ResourceRef(source_id=assoc.id, target_id=child.id, role="data_prop"),
                DatatypePropDetail(
                    resource_id=child.id, prop_name="value", datatype="integer"
                ),
            ]
        )
        publish_resource(session, child)
    for item in (old, new, assoc, owner, root):
        publish_resource(session, item)
    session.execute(delete(ResourceParent).where(ResourceParent.child_id == assoc.id))
    session.add(ResourceParent(child_id=assoc.id, parent_id=new.id))
    assoc.status = ResourceStatus.DRAFT
    if child is not None:
        session.get(DatatypePropDetail, child.id).datatype = "string"
        child.status = ResourceStatus.DRAFT
    publish_resource(session, assoc)
    session.add(
        OntologyResourceRef(ontology_id=onto.id, resource_id=root.id, pinned_revision=1)
    )
    if explicit_child:
        assert child is not None
        session.add(
            OntologyResourceRef(
                ontology_id=onto.id, resource_id=child.id, pinned_revision=2
            )
        )
    session.flush()
    if explicit_child:
        with pytest.raises(KGError) as error:
            working_context(session, onto)
        assert error.value.code == ErrorCode.REVISION_CONFLICT
        return
    context = working_context(session, onto)
    assert context.resolved_versions[assoc.id] == 1
    assert context.payloads[assoc.id]["parent_ids"] == [old.id]
    assert new.id not in context.payloads
    assert new.id not in context.resolved_versions
    if child is not None:
        assert context.resolved_versions[child.id] == 1


def model(session: Session) -> tuple[Ontology, ModelResource]:
    ns = register_namespace(session, "ex", "https://example.org/publication/")
    entity = create_entity_type(
        session,
        EntityTypeCreate(
            name="Equipment",
            namespace_id=ns.id,
            label_i18n={"zh-CN": "设备"},
        ),
    )
    publish_resource(session, entity)
    ontology = create_ontology(
        session,
        OntologyCreate(
            name="EquipmentModel",
            iri="https://example.org/publication/model",
            label_i18n={"zh-CN": "设备模型"},
            ref_resource_ids=[entity.id],
        ),
    )
    session.commit()
    return ontology, entity


@pytest.mark.parametrize("operation", ["validate", "publish"])
@pytest.mark.parametrize(
    "outcome",
    ["PASS", "VIOLATION", "NOT_RUN", "no_reasoner", "invalid_document", "unavailable"],
)
def test_http_validation_and_publication_use_injected_capabilities(
    session: Session, operation: str, outcome: str
) -> None:
    ontology, entity = model(session)
    ontology_id, entity_id = ontology.id, entity.id
    before_edit = ontology.edit_revision
    serialization_calls: list[
        tuple[OntologyRdfMetadata, dict[int, OntologyRdfResource]]
    ] = []

    class Documents(RdflibOntologyDocuments):
        def serialize(
            self,
            metadata: OntologyRdfMetadata,
            snapshots: dict[int, OntologyRdfResource],
            *,
            revision: int,
            rdf_format: OntologyExportFormat,
            rules: list[dict[str, object]] | None = None,
        ) -> str:
            assert revision == (1 if operation == "publish" else 0)
            assert rdf_format == OntologyExportFormat.TURTLE
            assert rules == []
            serialization_calls.append((metadata, snapshots))
            if outcome == "invalid_document":
                raise KGError(
                    ErrorCode.VALIDATION_VIOLATION, {"reason": "invalid_fixture"}
                )
            if outcome == "unavailable":
                raise NotImplementedError("fixture serializer unavailable")
            return "opaque-ontology-from-injected-documents"

    state = (
        ValidationState(outcome)
        if outcome in {"PASS", "VIOLATION", "NOT_RUN"}
        else ValidationState.PASS
    )
    backend = Mock(spec=SemanticBackend)
    backend.has_full_reasoner.return_value = outcome != "no_reasoner"
    backend.check_consistency.return_value = SemanticValidationReport(
        state=state,
        conforms=state == ValidationState.PASS,
        results_text="fixture-check",
    )

    def request_session() -> Iterator[Session]:
        with Session(session.get_bind(), expire_on_commit=False) as db:
            yield db

    app = FastAPI()
    install_error_handler(app)
    app.include_router(ontology_router)
    app.include_router(validation_router)
    app.dependency_overrides[get_session] = request_session
    app.dependency_overrides[ontology_documents] = Documents
    app.dependency_overrides[semantic_backend] = lambda: backend
    path = (
        f"/validation/ontologies/{ontology_id}"
        if operation == "validate"
        else f"/ontologies/{ontology_id}/publish"
    )
    with TestClient(app) as client:
        response = client.post(path)
    expected = (
        ValidationState.VIOLATION
        if outcome == "invalid_document"
        else ValidationState.NOT_RUN
        if outcome in {"no_reasoner", "unavailable"}
        else state
    )
    if outcome == "no_reasoner":
        assert serialization_calls == []
    else:
        assert len(serialization_calls) == 1
        metadata, snapshots = serialization_calls[0]
        assert metadata.iri == ontology.iri
        assert set(snapshots) == {entity_id}
        assert snapshots[entity_id].iri == entity.iri
    if outcome in {"no_reasoner", "invalid_document", "unavailable"}:
        backend.check_consistency.assert_not_called()
    else:
        backend.check_consistency.assert_called_once_with(
            "opaque-ontology-from-injected-documents"
        )
    session.expire_all()
    if operation == "publish" and expected != ValidationState.PASS:
        assert response.status_code == 422, response.text
        assert envelope(response)["code"] == "KG.VALIDATION_VIOLATION"
        assert {"check_code": "A08", "state": expected.value} in envelope(response)[
            "params"
        ]["checks"]
        assert ontology.current_revision == 0 and ontology.edit_revision == before_edit
        assert session.scalar(select(func.count()).select_from(OntologyRevision)) == 0
        assert session.scalar(select(func.count()).select_from(ValidationReport)) == 0
        assert session.scalar(select(func.count()).select_from(ValidationResult)) == 0
    else:
        assert response.status_code == 200, response.text
        report = session.scalar(select(ValidationReport))
        assert report is not None and len(report.results) == 8
        assert (
            next(row.state for row in report.results if row.check_code == "A08")
            == expected
        )
        assert ontology.current_revision == (1 if operation == "publish" else 0)


def test_unpublished_working_draft_executes_real_reasoner(session: Session) -> None:
    ontology, _ = model(session)
    report = run_ontology_validation(
        session,
        ontology.id,
        target=OntologyValidationTarget.WORKING,
        backend=RdflibBackend(),
        documents=RdflibOntologyDocuments(),
    )
    assert report.binding is not None
    assert report.binding["working_draft_id"] == f"ontology:{ontology.id}:working"
    assert report.binding["edit_revision"] == ontology.edit_revision
    assert report.binding["target"] == "WORKING"
    assert (
        next(row.state for row in report.results if row.check_code == "A08")
        == ValidationState.PASS
    )
    assert ontology.current_revision == 0


def test_old_report_cannot_authorize_changed_resource(session: Session) -> None:
    ontology, entity = model(session)
    initial = run_ontology_validation(
        session,
        ontology.id,
        target=OntologyValidationTarget.WORKING,
        backend=RdflibBackend(),
        documents=RdflibOntologyDocuments(),
    )
    original_digest = initial.binding["content_digest"]
    session.commit()
    entity.status = ResourceStatus.DRAFT
    entity.label_i18n = {"en-US": "Equipment"}
    publish_resource(session, entity)
    session.commit()
    before_edit = ontology.edit_revision
    ontology_id = ontology.id
    # 失败的发布请求会关闭 Session；下一次校验使用自己的 ORM 身份空间。
    with Session(session.get_bind(), expire_on_commit=False) as publish_session:
        with pytest.raises(KGError) as error, publish_session.begin():
            publishing = publish_session.get(Ontology, ontology_id)
            assert publishing is not None
            publish_ontology(
                publish_session,
                publishing,
                before_edit,
                documents=RdflibOntologyDocuments(),
                backend=RdflibBackend(),
            )
    assert error.value.code == ErrorCode.VALIDATION_VIOLATION
    assert {"check_code": "A02", "state": "VIOLATION"} in error.value.params["checks"]
    with Session(session.get_bind(), expire_on_commit=False) as validation_session:
        unchanged = validation_session.get(Ontology, ontology_id)
        assert unchanged is not None
        assert unchanged.current_revision == 0
        assert unchanged.edit_revision == before_edit
        assert (
            validation_session.scalar(
                select(func.count()).select_from(OntologyRevision)
            )
            == 0
        )
        assert (
            validation_session.scalar(
                select(func.count()).select_from(ValidationReport)
            )
            == 1
        )
        assert (
            validation_session.scalar(
                select(func.count()).select_from(ValidationResult)
            )
            == 8
        )
        historical = validation_session.get(ValidationReport, initial.id)
        assert historical is not None
        assert historical.binding["content_digest"] == original_digest
        assert (
            next(row.state for row in historical.results if row.check_code == "A02")
            == ValidationState.PASS
        )
        current = run_ontology_validation(
            validation_session,
            ontology_id,
            target=OntologyValidationTarget.WORKING,
            backend=RdflibBackend(),
            documents=RdflibOntologyDocuments(),
        )
        assert current.binding["content_digest"] != original_digest
        assert (
            next(row.state for row in current.results if row.check_code == "A02")
            == ValidationState.VIOLATION
        )
        validation_session.commit()
    with Session(session.get_bind()) as persisted_session:
        assert (
            persisted_session.scalar(select(func.count()).select_from(ValidationReport))
            == 2
        )
        assert (
            persisted_session.scalar(select(func.count()).select_from(ValidationResult))
            == 16
        )


def test_failed_publication_can_reuse_session_without_replacing_result_identities(
    session: Session,
) -> None:
    ontology, entity = model(session)
    initial = run_ontology_validation(
        session,
        ontology.id,
        backend=RdflibBackend(),
        documents=RdflibOntologyDocuments(),
    )
    initial_id = initial.id
    original_digest = initial.binding["content_digest"]
    initial_results = list(initial.results)
    session.commit()
    entity.status = ResourceStatus.DRAFT
    entity.label_i18n = {"en-US": "Equipment"}
    publish_resource(session, entity)
    session.commit()
    before_edit = ontology.edit_revision

    # Keep ExceptionInfo alive as a caller retaining the failed operation would.
    with pytest.raises(KGError) as failure, session.begin():
        publish_ontology(
            session,
            ontology,
            before_edit,
            documents=RdflibOntologyDocuments(),
            backend=RdflibBackend(),
        )
    assert failure.value.code == ErrorCode.VALIDATION_VIOLATION
    assert {"check_code": "A02", "state": "VIOLATION"} in failure.value.params["checks"]
    remaining = [
        row
        for row in session.identity_map.values()
        if isinstance(row, ValidationResult)
    ]
    assert {inspect(row).identity for row in remaining} == {
        inspect(row).identity for row in initial_results
    }
    assert session.scalar(select(func.count()).select_from(ValidationReport)) == 1
    assert session.scalar(select(func.count()).select_from(ValidationResult)) == 8
    assert ontology.current_revision == 0
    assert ontology.edit_revision == before_edit
    with warnings.catch_warnings():
        warnings.simplefilter("error", SAWarning)
        current = run_ontology_validation(
            session,
            ontology.id,
            backend=RdflibBackend(),
            documents=RdflibOntologyDocuments(),
        )
        assert len(current.results) == 8
        assert current.binding["content_digest"] != original_digest
        assert (
            next(row.state for row in current.results if row.check_code == "A02")
            == ValidationState.VIOLATION
        )
        session.commit()
    assert current.id != initial_id
    assert session.scalar(select(func.count()).select_from(ValidationReport)) == 2
    assert session.scalar(select(func.count()).select_from(ValidationResult)) == 16
    session.expire(initial)
    assert initial.binding["content_digest"] == original_digest
    assert (
        next(row.state for row in initial.results if row.check_code == "A02")
        == ValidationState.PASS
    )


def test_publish_rejects_required_not_run(session: Session) -> None:
    ontology, _ = model(session)
    backend = Mock(spec=SemanticBackend)
    backend.has_full_reasoner.return_value = False
    with pytest.raises(KGError) as error, session.begin():
        publish_ontology(
            session, ontology, backend=backend, documents=RdflibOntologyDocuments()
        )
    assert {"check_code": "A08", "state": "NOT_RUN"} in error.value.params["checks"]
    session.refresh(ontology)
    assert ontology.current_revision == 0
    assert session.scalar(select(func.count()).select_from(ValidationReport)) == 0


def test_successful_publication_keeps_digest_and_independent_draft_target(
    session: Session,
) -> None:
    ontology, _ = model(session)
    publish_ontology(
        session, ontology, documents=RdflibOntologyDocuments(), backend=RdflibBackend()
    )
    session.commit()
    frozen = session.scalar(select(OntologyRevision))
    assert frozen is not None
    evidence = frozen.metadata_snapshot["governance"]["validation"]
    report = session.get(ValidationReport, evidence["report_id"])
    assert report.binding["content_digest"] == evidence["content_digest"]
    old = run_ontology_validation(
        session,
        ontology.id,
        target=OntologyValidationTarget.PUBLISHED,
        backend=RdflibBackend(),
        documents=RdflibOntologyDocuments(),
    )
    ontology.definition_i18n = {"zh-CN": "工作稿新定义"}
    ontology.edit_revision += 1
    session.flush()
    working = run_ontology_validation(
        session,
        ontology.id,
        target=OntologyValidationTarget.WORKING,
        backend=RdflibBackend(),
        documents=RdflibOntologyDocuments(),
    )
    historical = run_ontology_validation(
        session,
        ontology.id,
        target=OntologyValidationTarget.PUBLISHED,
        backend=RdflibBackend(),
        documents=RdflibOntologyDocuments(),
    )
    assert working.binding["content_digest"] != old.binding["content_digest"]
    assert historical.binding == old.binding
    assert frozen.metadata_snapshot["definition_i18n"] is None


def test_historical_validation_uses_frozen_rules_and_template(session: Session) -> None:
    ontology, entity = model(session)
    template = create_template(
        session,
        TemplateCreate(
            name="EquipmentTemplate",
            label_i18n={"zh-CN": "设备模板"},
            source="ENTERPRISE",
            basis="Project test",
            resources=[TemplateResource(resource_id=entity.id, pinned_revision=1)],
        ),
    )
    ontology.template_id = template.id
    rule = Rule(
        identifier="EquipmentAxiom",
        name_i18n={"zh-CN": "设备公理"},
        category="SEMANTIC",
        source_kind="ENTERPRISE",
        source_reference="test",
        target_iri=entity.iri,
        severity="VIOLATION",
        language="OWL",
        expression=f"<{entity.iri}> "
        f"<http://www.w3.org/2000/01/rdf-schema#subClassOf> <{entity.iri}> .",
        execution="AUTO",
        positive_example="",
        negative_example="",
        revision=1,
    )
    session.add(rule)
    session.flush()
    session.add(
        OntologyRuleRef(ontology_id=ontology.id, rule_id=rule.id, pinned_revision=1)
    )
    publish_ontology(
        session, ontology, documents=RdflibOntologyDocuments(), backend=RdflibBackend()
    )
    session.commit()
    original = run_ontology_validation(
        session,
        ontology.id,
        target=OntologyValidationTarget.PUBLISHED,
        backend=RdflibBackend(),
        documents=RdflibOntologyDocuments(),
    )
    binding = original.binding
    template.payload = {"resources": [{"resource_id": 999, "pinned_revision": 1}]}
    template.revision += 1
    rule.expression = "invalid changed content"
    rule.revision += 1
    session.flush()
    historical = run_ontology_validation(
        session,
        ontology.id,
        target=OntologyValidationTarget.PUBLISHED,
        backend=RdflibBackend(),
        documents=RdflibOntologyDocuments(),
    )
    assert historical.binding == binding
    assert all(
        item.state == ValidationState.PASS
        for item in historical.results
        if item.check_code in {"A05", "A06", "A08"}
    )
    working = run_ontology_validation(
        session,
        ontology.id,
        target=OntologyValidationTarget.WORKING,
        backend=RdflibBackend(),
        documents=RdflibOntologyDocuments(),
    )
    assert any(
        item.state == ValidationState.VIOLATION
        for item in working.results
        if item.check_code in {"A05", "A06"}
    )


def test_legacy_template_applicability_is_not_guessed_from_live_metadata(
    session: Session,
) -> None:
    ontology, _ = model(session)
    publish_ontology(
        session, ontology, documents=RdflibOntologyDocuments(), backend=RdflibBackend()
    )
    session.commit()
    revision = session.scalar(select(OntologyRevision))
    revision.metadata_snapshot = {
        key: value
        for key, value in revision.metadata_snapshot.items()
        if key != "governance"
    }
    ontology.template_id = None
    session.flush()
    report = run_ontology_validation(
        session,
        ontology.id,
        target=OntologyValidationTarget.PUBLISHED,
        backend=RdflibBackend(),
        documents=RdflibOntologyDocuments(),
    )
    assert (
        next(item.state for item in report.results if item.check_code == "A06")
        == ValidationState.NOT_RUN
    )

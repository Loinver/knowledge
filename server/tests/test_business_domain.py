"""业务域管理集成测试（H-10）。"""

from __future__ import annotations

import pytest
from app.core.db import Base
from app.core.error_codes import ErrorCode
from app.core.errors import KGError
from app.domain.domain_service import (
    add_member,
    check_publish,
    create_domain,
    list_members,
    publish_domain,
    update_domain,
)
from app.domain.iri_service import register_namespace
from app.domain.status_service import publish_resource
from app.domain.type_service import create_entity_type
from app.schemas.domain import DomainCreate, DomainMemberAdd, DomainUpdate
from app.schemas.type import EntityTypeCreate
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker


@pytest.fixture()
def session(tmp_path):
    url = f"sqlite:///{tmp_path}/test.db"
    engine = create_engine(url)
    Base.metadata.create_all(engine)
    sf = sessionmaker(bind=engine, class_=Session, expire_on_commit=False)
    sess = sf()
    yield sess
    sess.close()
    Base.metadata.drop_all(engine)


@pytest.fixture()
def ns(session):
    return register_namespace(session, "kg", "https://example.org/kg#")


@pytest.fixture()
def published_type(session, ns):
    """已发布的实体类型。"""
    res = create_entity_type(
        session,
        EntityTypeCreate(
            name="Employee",
            namespace_id=ns.id,
            label_i18n={"zh-CN": "员工", "en-US": "Employee"},
        ),
    )
    publish_resource(session, res)
    session.commit()
    return res


def _make_domain(session, name="HR"):
    return create_domain(
        session,
        DomainCreate(
            name=name,
            iri=f"https://example.org/dom#{name}",
            label_i18n={"zh-CN": "人力资源", "en-US": "Human Resources"},
        ),
    )


def test_create_domain(session):
    domain = _make_domain(session)
    session.commit()
    assert domain.name == "HR"
    assert domain.status.value == "DRAFT"


def test_create_duplicate_rejected(session):
    _make_domain(session)
    with pytest.raises(KGError) as exc:
        _make_domain(session)
    assert exc.value.code == ErrorCode.ALREADY_EXISTS


def test_add_member(session, published_type):
    domain = _make_domain(session)
    session.commit()
    add_member(
        session,
        domain.id,
        DomainMemberAdd(resource_id=published_type.id),
    )
    session.commit()
    members = list_members(session, domain.id)
    assert len(members) == 1
    assert members[0].resource_id == published_type.id
    assert members[0].as_ref is False


def test_add_duplicate_member_rejected(session, published_type):
    domain = _make_domain(session)
    add_member(session, domain.id, DomainMemberAdd(resource_id=published_type.id))
    with pytest.raises(KGError) as exc:
        add_member(session, domain.id, DomainMemberAdd(resource_id=published_type.id))
    assert exc.value.code == ErrorCode.ALREADY_EXISTS


def test_add_nonexistent_member_rejected(session):
    domain = _make_domain(session)
    with pytest.raises(KGError) as exc:
        add_member(session, domain.id, DomainMemberAdd(resource_id=9999))
    assert exc.value.code == ErrorCode.RESOURCE_NOT_FOUND


def test_publish_check_blocks_unpublished(session, ns):
    """成员未发布时，发布检查不通过。"""
    res = create_entity_type(
        session,
        EntityTypeCreate(
            name="Employee",
            namespace_id=ns.id,
            label_i18n={"zh-CN": "员工"},
        ),
    )
    domain = _make_domain(session)
    add_member(session, domain.id, DomainMemberAdd(resource_id=res.id))
    session.commit()
    check = check_publish(session, domain)
    assert check.versions_available is False
    assert check.can_publish is False


def test_publish_check_passes_with_published(session, published_type):
    domain = _make_domain(session)
    add_member(session, domain.id, DomainMemberAdd(resource_id=published_type.id))
    session.commit()
    check = check_publish(session, domain)
    assert check.can_publish is True


def test_empty_domain_stays_draft_until_members_are_available(session) -> None:
    domain = _make_domain(session)
    session.commit()
    check = check_publish(session, domain)
    assert not check.can_publish and not check.member_exists
    assert check.issue_details[0].code == "empty"
    with pytest.raises(KGError):
        publish_domain(session, domain)
    session.rollback()
    assert domain.current_revision == 0
    assert domain.status.value == "DRAFT"


def test_domain_checks_published_relation_frozen_dependencies(session, ns) -> None:
    from app.domain.relation_service import create_relation_type
    from app.schemas.relation import EndpointSpec, RelationTypeCreate

    endpoints = [
        create_entity_type(
            session,
            EntityTypeCreate(name=name, namespace_id=ns.id, label_i18n={"zh-CN": name}),
        )
        for name in ("Person", "Company")
    ]
    relation = create_relation_type(
        session,
        RelationTypeCreate(
            name="worksFor",
            namespace_id=ns.id,
            label_i18n={"zh-CN": "任职"},
            domain_spec=EndpointSpec(type_id=endpoints[0].id),
            range_spec=EndpointSpec(type_id=endpoints[1].id),
        ),
    )
    publish_resource(session, relation)
    domain = _make_domain(session)
    add_member(session, domain.id, DomainMemberAdd(resource_id=relation.id))
    session.commit()
    check = check_publish(session, domain)
    assert check.versions_available and not check.dependencies_complete
    assert not check.can_publish
    assert check.issue_details[0].code == "dependency"
    assert check.issue_details[0].resource_id in [r.id for r in endpoints]
    for resource in endpoints:
        publish_resource(session, resource)
    session.commit()
    assert check_publish(session, domain).can_publish
    assert publish_domain(session, domain) == 1


def test_publish_domain(session, published_type):
    domain = _make_domain(session)
    add_member(session, domain.id, DomainMemberAdd(resource_id=published_type.id))
    session.commit()
    revision = publish_domain(session, domain)
    session.commit()
    assert revision == 1
    assert domain.current_revision == 1
    assert domain.status.value == "PUBLISHED"


def test_publish_blocked_when_unpublished(session, ns):
    res = create_entity_type(
        session,
        EntityTypeCreate(
            name="Employee",
            namespace_id=ns.id,
            label_i18n={"zh-CN": "员工"},
        ),
    )
    domain = _make_domain(session)
    add_member(session, domain.id, DomainMemberAdd(resource_id=res.id))
    session.commit()
    with pytest.raises(KGError) as exc:
        publish_domain(session, domain)
    assert exc.value.code == ErrorCode.VALIDATION_VIOLATION


def test_update_domain_if_match(session):
    domain = _make_domain(session)
    session.commit()
    update_domain(
        session,
        domain,
        DomainUpdate(label_i18n={"zh-CN": "新名", "en-US": "NewName"}, if_match=0),
    )
    session.commit()
    assert domain.label_i18n["zh-CN"] == "新名"


def test_update_revision_conflict(session):
    domain = _make_domain(session)
    session.commit()
    with pytest.raises(KGError) as exc:
        update_domain(
            session,
            domain,
            DomainUpdate(label_i18n={"zh-CN": "x"}, if_match=99),
        )
    assert exc.value.code == ErrorCode.REVISION_CONFLICT


def test_cross_domain_ref(session, published_type):
    """跨域引用：as_ref=True。"""
    domain_a = _make_domain(session, name="HR")
    domain_b = _make_domain(session, name="Finance")
    session.commit()
    add_member(
        session,
        domain_b.id,
        DomainMemberAdd(
            resource_id=published_type.id,
            as_ref=True,
            owner_domain_id=domain_a.id,
        ),
    )
    session.commit()
    members = list_members(session, domain_b.id)
    assert members[0].as_ref is True
    assert members[0].owner_domain_id == domain_a.id


def test_owner_domain_must_be_unique_per_resource(session, published_type):
    """维护责任域唯一：同一资源被第二个域声明维护责任时必须拒绝。"""
    domain_a = _make_domain(session, name="HR")
    domain_b = _make_domain(session, name="Finance")
    session.commit()
    add_member(
        session,
        domain_a.id,
        DomainMemberAdd(resource_id=published_type.id, owner_domain_id=domain_a.id),
    )
    session.commit()

    with pytest.raises(KGError) as exc:
        add_member(
            session,
            domain_b.id,
            DomainMemberAdd(resource_id=published_type.id, owner_domain_id=domain_b.id),
        )
    assert exc.value.code == ErrorCode.VALIDATION_VIOLATION
    assert exc.value.params["reason"] == "owner_domain_conflict"
    assert exc.value.params["owner_domain_id"] == domain_a.id


def test_owner_domain_allows_repeating_same_owner(session, published_type):
    """重复声明同一个维护域不算冲突，跨域引用仍可保留同一责任域。"""
    domain_a = _make_domain(session, name="HR")
    domain_b = _make_domain(session, name="Finance")
    session.commit()
    add_member(
        session,
        domain_a.id,
        DomainMemberAdd(resource_id=published_type.id, owner_domain_id=domain_a.id),
    )
    add_member(
        session,
        domain_b.id,
        DomainMemberAdd(
            resource_id=published_type.id,
            as_ref=True,
            owner_domain_id=domain_a.id,
        ),
    )
    session.commit()
    members = list_members(session, domain_b.id)
    assert members[0].owner_domain_id == domain_a.id


def test_owner_domain_must_exist(session, published_type):
    """维护责任域必须指向已存在的业务域。"""
    domain = _make_domain(session, name="HR")
    session.commit()
    with pytest.raises(KGError) as exc:
        add_member(
            session,
            domain.id,
            DomainMemberAdd(resource_id=published_type.id, owner_domain_id=9999),
        )
    assert exc.value.code == ErrorCode.RESOURCE_NOT_FOUND
    assert exc.value.params["owner_domain_id"] == 9999

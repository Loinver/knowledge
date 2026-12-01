"""ORM 元数据定义，不创建 Engine、Session 或读取数据库配置。"""

from __future__ import annotations

from sqlalchemy.orm import DeclarativeBase


class Base(DeclarativeBase):
    """所有 ORM 模型共用的声明式基类。"""

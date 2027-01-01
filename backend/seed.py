#!/usr/bin/env python3
"""
StarNet Business OS — Production Seed Script
Seeds IAM roles, permissions, and the master admin account.
No demo/test data is created.
"""

import sys
import os
sys.path.insert(0, os.path.dirname(__file__))

from database import engine, SessionLocal, Base
import models.role
import models.user
import models.package
import models.customer
import models.invoice
import models.payment
import models.activity_log
import models.login_log

from models.role import Role, Permission, user_roles_table
from models.user import User
from models.activity_log import ActivityLog
from passlib.context import CryptContext
from sqlalchemy import text

RESOURCES = [
    "users", "roles", "permissions",
    "customers", "billing", "payments",
    "packages", "reports", "activity_logs",
    "settings", "partners", "finance", "backup",
    "collections", "sms",
]
ACTIONS = ["view", "create", "update", "delete", "export", "approve"]

RESOURCE_LABELS = {
    "users":         "User Management",
    "roles":         "Role Management",
    "permissions":   "Permission Management",
    "customers":     "Customer Management",
    "billing":       "Billing & Invoices",
    "payments":      "Payment Management",
    "packages":      "Package Management",
    "reports":       "Reports & Analytics",
    "activity_logs": "Activity Logs",
    "settings":      "ISP Settings",
    "partners":      "Partner Management",
    "finance":       "Financial Management",
    "backup":        "Backup & Recovery",
    "collections":   "Collector Workflow",
    "sms":           "SMS Management",
}

ACTION_LABELS = {
    "view":    "View",
    "create":  "Create",
    "update":  "Update",
    "delete":  "Delete",
    "export":  "Export",
    "approve": "Approve",
}

DEFAULT_ROLES = [
    {
        "name": "super_admin",
        "display_name": "Super Admin",
        "description": "Full system access with all permissions",
        "is_system": True,
        "permissions": "*",
    },
    {
        "name": "admin",
        "display_name": "Admin",
        "description": "Administrative access to most modules",
        "is_system": True,
        "permissions": [
            "users:view", "users:create", "users:update", "users:delete",
            "roles:view", "roles:create", "roles:update",
            "permissions:view",
            "customers:view", "customers:create", "customers:update", "customers:delete", "customers:export",
            "billing:view", "billing:create", "billing:update", "billing:delete", "billing:export", "billing:approve",
            "payments:view", "payments:create", "payments:update", "payments:export",
            "packages:view", "packages:create", "packages:update", "packages:delete",
            "reports:view", "reports:export",
            "activity_logs:view", "activity_logs:export",
            "settings:view", "settings:update",
            "partners:view", "partners:create", "partners:update",
            "finance:view", "finance:create", "finance:update", "finance:export",
            "backup:view", "backup:create",
            "collections:view", "collections:create", "collections:update", "collections:delete",
            "sms:view", "sms:create", "sms:export",
        ],
    },
    {
        "name": "manager",
        "display_name": "Manager",
        "description": "Management access to operational modules",
        "is_system": True,
        "permissions": [
            "customers:view", "customers:create", "customers:update", "customers:export",
            "billing:view", "billing:create", "billing:update", "billing:export", "billing:approve",
            "payments:view", "payments:create", "payments:update", "payments:export",
            "packages:view", "packages:create", "packages:update",
            "reports:view", "reports:export",
            "activity_logs:view",
            "finance:view", "finance:create", "finance:update", "finance:export",
            "collections:view", "collections:create", "collections:update",
            "sms:view", "sms:create",
        ],
    },
    {
        "name": "supervisor",
        "display_name": "Supervisor",
        "description": "Supervisory access to customer & billing modules",
        "is_system": True,
        "permissions": [
            "customers:view", "customers:create", "customers:update", "customers:export",
            "billing:view", "billing:create", "billing:update", "billing:export",
            "payments:view", "payments:create", "payments:update",
            "packages:view",
            "reports:view", "reports:export",
            "activity_logs:view",
            "collections:view", "collections:create", "collections:update",
            "sms:view",
        ],
    },
    {
        "name": "bill_collector",
        "display_name": "Bill Collector",
        "description": "Access to billing and payment collection",
        "is_system": True,
        "permissions": [
            "customers:view",
            "billing:view", "billing:create", "billing:update", "billing:export",
            "payments:view", "payments:create", "payments:update",
            "packages:view",
            "collections:view", "collections:update",
        ],
    },
    {
        "name": "accountant",
        "display_name": "Accountant",
        "description": "Financial and reporting access",
        "is_system": True,
        "permissions": [
            "customers:view", "customers:export",
            "billing:view", "billing:create", "billing:update", "billing:export", "billing:approve",
            "payments:view", "payments:create", "payments:update", "payments:export",
            "packages:view",
            "reports:view", "reports:create", "reports:export",
            "activity_logs:view",
            "finance:view", "finance:create", "finance:update", "finance:export",
        ],
    },
    {
        "name": "customer_support",
        "display_name": "Customer Support",
        "description": "Customer-facing billing support access",
        "is_system": True,
        "permissions": [
            "customers:view", "customers:create", "customers:update",
            "billing:view",
            "payments:view",
            "packages:view",
            "collections:view",
            "sms:view",
        ],
    },
    {
        "name": "technician",
        "display_name": "Technician",
        "description": "Field technician access for billing collection",
        "is_system": True,
        "permissions": [
            "customers:view",
            "packages:view",
            "collections:view", "collections:create", "collections:update",
        ],
    },
]

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


def seed_iam(db):
    """Seed permissions and roles. Safe to call on an existing DB (idempotent)."""
    perm_map: dict[str, Permission] = {}
    for resource in RESOURCES:
        for action in ACTIONS:
            existing = db.query(Permission).filter_by(resource=resource, action=action).first()
            if not existing:
                p = Permission(
                    resource=resource,
                    action=action,
                    display_name=f"{ACTION_LABELS[action]} {RESOURCE_LABELS[resource]}",
                )
                db.add(p)
                perm_map[f"{resource}:{action}"] = p
            else:
                perm_map[f"{resource}:{action}"] = existing
    db.commit()

    for rd in DEFAULT_ROLES:
        existing_role = db.query(Role).filter_by(name=rd["name"]).first()
        if not existing_role:
            role = Role(
                name=rd["name"],
                display_name=rd["display_name"],
                description=rd["description"],
                is_system=rd["is_system"],
            )
            if rd["permissions"] == "*":
                role.permissions = list(perm_map.values())
            else:
                role.permissions = [perm_map[k] for k in rd["permissions"] if k in perm_map]
            db.add(role)
        else:
            # Update permissions for existing roles (keep in sync)
            if rd["permissions"] == "*":
                existing_role.permissions = list(perm_map.values())
            else:
                existing_role.permissions = [perm_map[k] for k in rd["permissions"] if k in perm_map]
    db.commit()
    print("✅ IAM permissions and roles seeded")


def seed():
    """Production seed: master admin + IAM only. No demo data."""
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()

    try:
        # Clear any existing data
        db.execute(user_roles_table.delete())
        from models.activity_log import ActivityLog as AL
        from models.payment import Payment as Pmt
        from models.invoice import Invoice as Inv
        from models.customer import Customer as Cust
        from models.package import Package as Pkg
        from models.login_log import LoginLog as LL
        db.query(AL).delete()
        db.query(Pmt).delete()
        db.query(Inv).delete()
        db.query(Cust).delete()
        db.query(Pkg).delete()
        db.query(User).delete()
        db.query(LL).delete()
        db.execute(text("DELETE FROM role_permissions"))
        db.query(Role).delete()
        db.query(Permission).delete()
        db.commit()

        # Seed IAM
        seed_iam(db)

        # Master admin
        super_admin_role = db.query(Role).filter_by(name="super_admin").first()
        admin_password = os.getenv("ADMIN_PASSWORD", "admin@starnetISP")
        admin = User(
            username="admin",
            hashed_password=pwd_context.hash(admin_password),
            name="Mumain Ahmed Sumon",
            email="sumon@starnet.com",
            role="super_admin",
            is_active=True,
        )
        db.add(admin)
        db.commit()
        db.refresh(admin)
        if super_admin_role:
            admin.iam_roles = [super_admin_role]
        db.commit()

        db.add(ActivityLog(
            user_id=admin.id,
            user_name=admin.name,
            action="SYSTEM",
            description="Production database initialized by seed.py",
        ))
        db.commit()

        print("\n✅ Production seed completed")
        print("─" * 40)
        print("Master Admin Login:")
        print("  Username : admin")
        if os.getenv("ADMIN_PASSWORD"):
            print("  Password : (set via ADMIN_PASSWORD env var)")
        else:
            print("  Password : admin@starnetISP  ⚠️  Change this immediately!")
        print("─" * 40)

    except Exception as e:
        db.rollback()
        print(f"❌ Seed failed: {e}")
        raise
    finally:
        db.close()


if __name__ == "__main__":
    seed()

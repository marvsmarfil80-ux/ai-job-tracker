"""add emails.match_reason and jobs.source_email_id

Revision ID: 0006
Revises: 0005
Create Date: 2026-12-01 05:00:00.000000

Existing emails get match_reason allowed_sender, because every stored email
came through the allowlist. The downgrade drops both columns, so every match
reason and every link from a job to its alert email is lost.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = '0006'
down_revision: Union[str, Sequence[str], None] = '0005'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('emails', sa.Column('match_reason', sa.Text(), nullable=True))
    op.create_check_constraint(
        op.f('ck_emails_match_reason_valid'),
        'emails',
        "match_reason IS NULL OR match_reason IN ('allowed_sender', 'company', 'keyword')",
    )
    op.execute("UPDATE emails SET match_reason = 'allowed_sender' WHERE match_reason IS NULL")
    op.add_column('jobs', sa.Column('source_email_id', sa.BigInteger(), nullable=True))
    op.create_foreign_key(
        op.f('fk_jobs_source_email_id_emails'),
        'jobs',
        'emails',
        ['source_email_id'],
        ['id'],
        ondelete='SET NULL',
    )
    op.create_index(op.f('ix_jobs_source_email_id'), 'jobs', ['source_email_id'])


def downgrade() -> None:
    op.drop_index(op.f('ix_jobs_source_email_id'), table_name='jobs')
    op.drop_constraint(op.f('fk_jobs_source_email_id_emails'), 'jobs', type_='foreignkey')
    op.drop_column('jobs', 'source_email_id')
    op.drop_constraint(op.f('ck_emails_match_reason_valid'), 'emails', type_='check')
    op.drop_column('emails', 'match_reason')
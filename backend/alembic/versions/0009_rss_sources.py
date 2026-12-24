import sqlalchemy as sa
from alembic import op

revision = "0009"
down_revision = "0008"
branch_labels = None
depends_on = None

OLD_SOURCES = (
    "source IN ('weworkremotely', 'remoteok', 'remotive', "
    "'linkedin_email', 'extension', 'manual')"
)
NEW_SOURCES = OLD_SOURCES + " OR source ~ '^rss_[a-z0-9_]+$'"


def upgrade() -> None:
    op.add_column("sources", sa.Column("feed_url", sa.Text(), nullable=True))
    op.drop_constraint(op.f("ck_jobs_source_valid"), "jobs", type_="check")
    op.create_check_constraint(op.f("ck_jobs_source_valid"), "jobs", NEW_SOURCES)


def downgrade() -> None:
    op.drop_constraint(op.f("ck_jobs_source_valid"), "jobs", type_="check")
    op.create_check_constraint(op.f("ck_jobs_source_valid"), "jobs", OLD_SOURCES)
    op.drop_column("sources", "feed_url")
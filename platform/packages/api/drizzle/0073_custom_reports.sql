CREATE TABLE "custom_report_owner_events" (
	"id" text PRIMARY KEY NOT NULL,
	"owner_id" text NOT NULL,
	"kind" text NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "custom_report_owner_events_kind_check" CHECK ("custom_report_owner_events"."kind" IN ('preview', 'submit'))
);
--> statement-breakpoint
CREATE TABLE "custom_report_revisions" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"report_id" text NOT NULL,
	"void_sql" text NOT NULL,
	"compiled_sql" text NOT NULL,
	"columns" jsonb NOT NULL,
	"sensitive_columns" text[] DEFAULT '{}'::text[] NOT NULL,
	"tier" text NOT NULL,
	"window_seconds" integer NOT NULL,
	"estimate" jsonb,
	"submitted_by" text,
	"submitted_at" timestamp with time zone,
	"decision" text,
	"decided_by" text,
	"decided_at" timestamp with time zone,
	"note" text,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "custom_report_revisions_decision_check" CHECK ("custom_report_revisions"."decision" IS NULL OR "custom_report_revisions"."decision" IN ('approved', 'rejected', 'auto'))
);
--> statement-breakpoint
CREATE TABLE "custom_report_runs" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"report_id" text NOT NULL,
	"revision_id" text NOT NULL,
	"kind" text NOT NULL,
	"window_from" timestamp with time zone NOT NULL,
	"window_to" timestamp with time zone NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone,
	"status" text NOT NULL,
	"error" text,
	"rows" integer DEFAULT 0 NOT NULL,
	"bytes" integer DEFAULT 0 NOT NULL,
	"elapsed_ms" integer,
	"sensitive" boolean DEFAULT false NOT NULL,
	"estimated" boolean DEFAULT false NOT NULL,
	"result" jsonb,
	CONSTRAINT "custom_report_runs_kind_check" CHECK ("custom_report_runs"."kind" IN ('scheduled', 'manual', 'preview', 'estimate')),
	CONSTRAINT "custom_report_runs_status_check" CHECK ("custom_report_runs"."status" IN ('ok', 'truncated', 'failed', 'skipped'))
);
--> statement-breakpoint
CREATE TABLE "custom_reports" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"name" text NOT NULL,
	"state" text DEFAULT 'draft' NOT NULL,
	"tier" text,
	"window_seconds" integer,
	"row_cap" integer,
	"approved_revision_id" text,
	"current_revision_id" text,
	"paused_reason" text,
	"consecutive_failures" integer DEFAULT 0 NOT NULL,
	"next_run_at" timestamp with time zone,
	"approved_at" timestamp with time zone,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "custom_reports_project_name" UNIQUE("project_id","name"),
	CONSTRAINT "custom_reports_state_check" CHECK ("custom_reports"."state" IN ('draft', 'estimating', 'pending', 'active', 'paused', 'rejected')),
	CONSTRAINT "custom_reports_paused_reason_check" CHECK ("custom_reports"."paused_reason" IS NULL OR "custom_reports"."paused_reason" IN ('owner', 'admin', 'failing', 'over_cap'))
);
--> statement-breakpoint
ALTER TABLE "custom_report_owner_events" ADD CONSTRAINT "custom_report_owner_events_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "custom_report_revisions" ADD CONSTRAINT "custom_report_revisions_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "custom_report_revisions" ADD CONSTRAINT "custom_report_revisions_report_id_custom_reports_id_fk" FOREIGN KEY ("report_id") REFERENCES "public"."custom_reports"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "custom_report_revisions" ADD CONSTRAINT "custom_report_revisions_submitted_by_users_id_fk" FOREIGN KEY ("submitted_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "custom_report_revisions" ADD CONSTRAINT "custom_report_revisions_decided_by_users_id_fk" FOREIGN KEY ("decided_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "custom_report_revisions" ADD CONSTRAINT "custom_report_revisions_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "custom_report_runs" ADD CONSTRAINT "custom_report_runs_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "custom_report_runs" ADD CONSTRAINT "custom_report_runs_report_id_custom_reports_id_fk" FOREIGN KEY ("report_id") REFERENCES "public"."custom_reports"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "custom_report_runs" ADD CONSTRAINT "custom_report_runs_revision_id_custom_report_revisions_id_fk" FOREIGN KEY ("revision_id") REFERENCES "public"."custom_report_revisions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "custom_reports" ADD CONSTRAINT "custom_reports_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "custom_reports" ADD CONSTRAINT "custom_reports_approved_revision_id_custom_report_revisions_id_fk" FOREIGN KEY ("approved_revision_id") REFERENCES "public"."custom_report_revisions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "custom_reports" ADD CONSTRAINT "custom_reports_current_revision_id_custom_report_revisions_id_fk" FOREIGN KEY ("current_revision_id") REFERENCES "public"."custom_report_revisions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "custom_reports" ADD CONSTRAINT "custom_reports_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_custom_report_owner_events" ON "custom_report_owner_events" USING btree ("owner_id","kind","at");--> statement-breakpoint
CREATE INDEX "idx_custom_report_revisions_report" ON "custom_report_revisions" USING btree ("report_id","created_at");--> statement-breakpoint
CREATE INDEX "idx_custom_report_runs_report" ON "custom_report_runs" USING btree ("report_id","started_at");--> statement-breakpoint
CREATE INDEX "idx_custom_report_runs_window_to" ON "custom_report_runs" USING btree ("window_to");--> statement-breakpoint
CREATE INDEX "idx_custom_reports_state" ON "custom_reports" USING btree ("state");--> statement-breakpoint
CREATE INDEX "idx_custom_reports_next_run" ON "custom_reports" USING btree ("next_run_at");
CREATE TYPE "public"."status_reserva" AS ENUM('pendente', 'confirmada', 'cancelada');--> statement-breakpoint
CREATE TABLE "reservas" (
	"id" uuid PRIMARY KEY NOT NULL,
	"unidade" text NOT NULL,
	"data" date NOT NULL,
	"horario" smallint NOT NULL,
	"pessoas" smallint NOT NULL,
	"nome" text NOT NULL,
	"telefone" text NOT NULL,
	"status" "status_reserva" DEFAULT 'pendente' NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "reservas" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE INDEX "reservas_agenda_idx" ON "reservas" USING btree ("data","horario");
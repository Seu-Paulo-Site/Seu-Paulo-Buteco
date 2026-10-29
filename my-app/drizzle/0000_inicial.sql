CREATE TYPE "public"."metodo_refeicao" AS ENUM('qr', 'manual', 'convidado');--> statement-breakpoint
CREATE TYPE "public"."origem_funcionario" AS ENUM('convite', 'csv', 'manual');--> statement-breakpoint
CREATE TYPE "public"."papel" AS ENUM('admin', 'gestor', 'funcionario', 'atendente');--> statement-breakpoint
CREATE TYPE "public"."status_empresa" AS ENUM('em_analise', 'ativa', 'recusada', 'desativada');--> statement-breakpoint
CREATE TYPE "public"."status_fechamento" AS ENUM('aberto', 'enviado', 'pago');--> statement-breakpoint
CREATE TYPE "public"."status_funcionario" AS ENUM('aguardando', 'aprovado', 'recusado', 'desativado');--> statement-breakpoint
CREATE TYPE "public"."status_refeicao" AS ENUM('valida', 'cancelada');--> statement-breakpoint
CREATE TYPE "public"."tipo_arquivo" AS ENUM('foto', 'assinatura');--> statement-breakpoint
CREATE TYPE "public"."tipo_link" AS ENUM('ativacao', 'redefinicao');--> statement-breakpoint
CREATE TABLE "arquivos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tipo" "tipo_arquivo" NOT NULL,
	"mime" text NOT NULL,
	"dados" "bytea" NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "auditoria" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"quando" timestamp with time zone DEFAULT now() NOT NULL,
	"ator_id" uuid,
	"papel" "papel",
	"acao" text NOT NULL,
	"entidade" text,
	"entidade_id" text,
	"empresa_id" uuid,
	"tablet_id" uuid,
	"detalhes" jsonb
);
--> statement-breakpoint
CREATE TABLE "avaliacoes" (
	"refeicao_id" uuid PRIMARY KEY NOT NULL,
	"nota" smallint NOT NULL,
	"comentario" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "confirmacoes" (
	"funcionario_id" uuid NOT NULL,
	"data" date NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "confirmacoes_funcionario_id_data_pk" PRIMARY KEY("funcionario_id","data")
);
--> statement-breakpoint
CREATE TABLE "convidados" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"nome" text NOT NULL,
	"observacao" text,
	"data" date NOT NULL,
	"autorizado_por" uuid NOT NULL,
	"cancelado_em" timestamp with time zone,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "empresas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cnpj" text NOT NULL,
	"razao_social" text NOT NULL,
	"nome_fantasia" text NOT NULL,
	"responsavel" text NOT NULL,
	"email" text NOT NULL,
	"telefone" text NOT NULL,
	"status" "status_empresa" DEFAULT 'em_analise' NOT NULL,
	"valor_refeicao_centavos" integer DEFAULT 2990 NOT NULL,
	"dias_permitidos" smallint DEFAULT 60 NOT NULL,
	"almoco_inicio" smallint DEFAULT 690 NOT NULL,
	"almoco_fim" smallint DEFAULT 900 NOT NULL,
	"limite_diario_padrao" smallint DEFAULT 1 NOT NULL,
	"limite_mensal_padrao" smallint,
	"aceita_convidado" boolean DEFAULT true NOT NULL,
	"exige_confirmacao" boolean DEFAULT false NOT NULL,
	"confirmacao_ate" smallint DEFAULT 600 NOT NULL,
	"codigo_convite" text NOT NULL,
	"aprovada_em" timestamp with time zone,
	"aprovada_por" uuid,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "empresas_cnpj_unique" UNIQUE("cnpj"),
	CONSTRAINT "empresas_codigo_convite_unique" UNIQUE("codigo_convite")
);
--> statement-breakpoint
CREATE TABLE "fechamentos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"competencia" text NOT NULL,
	"status" "status_fechamento" DEFAULT 'aberto' NOT NULL,
	"quantidade" integer DEFAULT 0 NOT NULL,
	"total_centavos" integer DEFAULT 0 NOT NULL,
	"gerado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"gerado_por" uuid,
	"enviado_em" timestamp with time zone,
	"pago_em" timestamp with time zone,
	"pagamento_ref" text
);
--> statement-breakpoint
CREATE TABLE "funcionarios" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"usuario_id" uuid NOT NULL,
	"empresa_id" uuid NOT NULL,
	"foto_id" uuid,
	"setor" text,
	"status" "status_funcionario" DEFAULT 'aguardando' NOT NULL,
	"origem" "origem_funcionario" NOT NULL,
	"lgpd_aceite_em" timestamp with time zone,
	"lgpd_versao" text,
	"dias_permitidos" smallint,
	"limite_diario" smallint,
	"limite_mensal" smallint,
	"decidido_em" timestamp with time zone,
	"decidido_por" uuid,
	"desativado_em" timestamp with time zone,
	"anonimizado_em" timestamp with time zone,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "funcionarios_usuario_id_unique" UNIQUE("usuario_id")
);
--> statement-breakpoint
CREATE TABLE "limites" (
	"chave" text PRIMARY KEY NOT NULL,
	"contagem" integer DEFAULT 0 NOT NULL,
	"expira_em" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "links" (
	"token_hash" text PRIMARY KEY NOT NULL,
	"usuario_id" uuid NOT NULL,
	"tipo" "tipo_link" NOT NULL,
	"expira_em" timestamp with time zone NOT NULL,
	"usado_em" timestamp with time zone,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pratos_do_dia" (
	"data" date PRIMARY KEY NOT NULL,
	"nome" text NOT NULL,
	"descricao" text,
	"acompanhamentos" text DEFAULT 'arroz, feijão, farofa, ovo e salada' NOT NULL,
	"atualizado_por" uuid,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "refeicoes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"funcionario_id" uuid,
	"convidado_id" uuid,
	"data" date NOT NULL,
	"seq" smallint NOT NULL,
	"registrada_em" timestamp with time zone DEFAULT now() NOT NULL,
	"capturada_em" timestamp with time zone NOT NULL,
	"offline" boolean DEFAULT false NOT NULL,
	"valor_centavos" integer NOT NULL,
	"atendente_id" uuid NOT NULL,
	"tablet_id" uuid,
	"metodo" "metodo_refeicao" NOT NULL,
	"assinatura_id" uuid,
	"idempotency_key" text NOT NULL,
	"token_jti" text,
	"status" "status_refeicao" DEFAULT 'valida' NOT NULL,
	"cancelada_em" timestamp with time zone,
	"cancelada_por" uuid,
	"motivo_cancelamento" text,
	CONSTRAINT "refeicoes_idempotency_key_unique" UNIQUE("idempotency_key"),
	CONSTRAINT "refeicoes_token_jti_unique" UNIQUE("token_jti")
);
--> statement-breakpoint
CREATE TABLE "sessoes" (
	"id" text PRIMARY KEY NOT NULL,
	"usuario_id" uuid NOT NULL,
	"tablet_id" uuid,
	"expira_em" timestamp with time zone NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tablets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nome" text NOT NULL,
	"token_hash" text,
	"codigo_hash" text,
	"codigo_expira_em" timestamp with time zone,
	"ativo" boolean DEFAULT true NOT NULL,
	"ultimo_contato" timestamp with time zone,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tablets_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
CREATE TABLE "usuarios" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"papel" "papel" NOT NULL,
	"nome" text NOT NULL,
	"email" text,
	"telefone" text,
	"cpf_cifrado" text,
	"cpf_hash" text,
	"senha_hash" text,
	"empresa_id" uuid,
	"ativo" boolean DEFAULT true NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "usuarios_cpf_hash_unique" UNIQUE("cpf_hash")
);
--> statement-breakpoint
ALTER TABLE "avaliacoes" ADD CONSTRAINT "avaliacoes_refeicao_id_refeicoes_id_fk" FOREIGN KEY ("refeicao_id") REFERENCES "public"."refeicoes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "confirmacoes" ADD CONSTRAINT "confirmacoes_funcionario_id_funcionarios_id_fk" FOREIGN KEY ("funcionario_id") REFERENCES "public"."funcionarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "convidados" ADD CONSTRAINT "convidados_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "convidados" ADD CONSTRAINT "convidados_autorizado_por_usuarios_id_fk" FOREIGN KEY ("autorizado_por") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fechamentos" ADD CONSTRAINT "fechamentos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fechamentos" ADD CONSTRAINT "fechamentos_gerado_por_usuarios_id_fk" FOREIGN KEY ("gerado_por") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "funcionarios" ADD CONSTRAINT "funcionarios_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "funcionarios" ADD CONSTRAINT "funcionarios_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "funcionarios" ADD CONSTRAINT "funcionarios_foto_id_arquivos_id_fk" FOREIGN KEY ("foto_id") REFERENCES "public"."arquivos"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "links" ADD CONSTRAINT "links_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pratos_do_dia" ADD CONSTRAINT "pratos_do_dia_atualizado_por_usuarios_id_fk" FOREIGN KEY ("atualizado_por") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "refeicoes" ADD CONSTRAINT "refeicoes_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "refeicoes" ADD CONSTRAINT "refeicoes_funcionario_id_funcionarios_id_fk" FOREIGN KEY ("funcionario_id") REFERENCES "public"."funcionarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "refeicoes" ADD CONSTRAINT "refeicoes_convidado_id_convidados_id_fk" FOREIGN KEY ("convidado_id") REFERENCES "public"."convidados"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "refeicoes" ADD CONSTRAINT "refeicoes_atendente_id_usuarios_id_fk" FOREIGN KEY ("atendente_id") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "refeicoes" ADD CONSTRAINT "refeicoes_tablet_id_tablets_id_fk" FOREIGN KEY ("tablet_id") REFERENCES "public"."tablets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "refeicoes" ADD CONSTRAINT "refeicoes_assinatura_id_arquivos_id_fk" FOREIGN KEY ("assinatura_id") REFERENCES "public"."arquivos"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "refeicoes" ADD CONSTRAINT "refeicoes_cancelada_por_usuarios_id_fk" FOREIGN KEY ("cancelada_por") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessoes" ADD CONSTRAINT "sessoes_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessoes" ADD CONSTRAINT "sessoes_tablet_id_tablets_id_fk" FOREIGN KEY ("tablet_id") REFERENCES "public"."tablets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "usuarios" ADD CONSTRAINT "usuarios_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "auditoria_quando" ON "auditoria" USING btree ("quando");--> statement-breakpoint
CREATE INDEX "auditoria_empresa" ON "auditoria" USING btree ("empresa_id","quando");--> statement-breakpoint
CREATE INDEX "convidados_data" ON "convidados" USING btree ("data","empresa_id");--> statement-breakpoint
CREATE UNIQUE INDEX "fechamentos_empresa_competencia" ON "fechamentos" USING btree ("empresa_id","competencia");--> statement-breakpoint
CREATE INDEX "funcionarios_empresa" ON "funcionarios" USING btree ("empresa_id","status");--> statement-breakpoint
CREATE UNIQUE INDEX "refeicoes_funcionario_dia_seq" ON "refeicoes" USING btree ("funcionario_id","data","seq");--> statement-breakpoint
CREATE UNIQUE INDEX "refeicoes_convidado_unica" ON "refeicoes" USING btree ("convidado_id") WHERE "refeicoes"."status" = 'valida' AND "refeicoes"."convidado_id" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "refeicoes_empresa_data" ON "refeicoes" USING btree ("empresa_id","data");--> statement-breakpoint
CREATE INDEX "refeicoes_data" ON "refeicoes" USING btree ("data");--> statement-breakpoint
CREATE UNIQUE INDEX "usuarios_email_unico" ON "usuarios" USING btree ("email") WHERE "usuarios"."email" IS NOT NULL;
CREATE TABLE "configuracao_reservas" (
	"id" boolean PRIMARY KEY DEFAULT true NOT NULL,
	"ativas" boolean DEFAULT false NOT NULL,
	CONSTRAINT "configuracao_reservas_unica" CHECK ("configuracao_reservas"."id")
);
--> statement-breakpoint
ALTER TABLE "configuracao_reservas" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
INSERT INTO "public"."configuracao_reservas" DEFAULT VALUES;
--> statement-breakpoint
CREATE FUNCTION "public"."reservas_verificar_abertura"() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE abertas boolean;
BEGIN
  -- A mudança de estado e a entrada de novos pedidos têm uma ordem única,
  -- inclusive quando o cliente já estava com o formulário aberto.
  SELECT ativas INTO abertas FROM "public"."configuracao_reservas" WHERE id FOR SHARE;
  IF abertas IS NOT TRUE THEN
    RAISE EXCEPTION 'Reservas desativadas'
      USING ERRCODE = '23514', CONSTRAINT = 'reservas_desativadas';
  END IF;
  RETURN NULL;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER reservas_abertura AFTER INSERT ON "public"."reservas"
FOR EACH ROW EXECUTE FUNCTION "public"."reservas_verificar_abertura"();

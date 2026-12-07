ALTER TABLE "reservas" ADD CONSTRAINT "reservas_pessoas_positivas" CHECK ("reservas"."pessoas" > 0);
--> statement-breakpoint
CREATE OR REPLACE FUNCTION "public"."reservas_validar_limite_diario"() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  capacidade CONSTANT integer := 40;
  ocupados bigint;
BEGIN
  IF NEW.status = 'cancelada' THEN
    RETURN NULL;
  END IF;
  IF TG_OP = 'UPDATE' THEN
    -- Permite confirmar e reduzir grupos existentes, inclusive em datas que
    -- já excediam a capacidade antes da mudança de regra.
    IF OLD.status <> 'cancelada' AND OLD.data = NEW.data AND NEW.pessoas <= OLD.pessoas THEN
      RETURN NULL;
    END IF;
  END IF;
  PERFORM pg_advisory_xact_lock(hashtext(TG_TABLE_SCHEMA || '.reservas'), NEW.data - DATE '2000-01-01');
  SELECT sum(pessoas) INTO ocupados FROM "public"."reservas"
    WHERE data = NEW.data AND status <> 'cancelada';
  IF ocupados > capacidade THEN
    RAISE EXCEPTION 'Lugares insuficientes para o grupo'
      USING ERRCODE = '23514', CONSTRAINT = 'reservas_capacidade_diaria',
            DETAIL = greatest(0, capacidade - (ocupados - NEW.pessoas))::text;
  END IF;
  RETURN NULL;
END;
$$;
--> statement-breakpoint
DROP TRIGGER reservas_limite_diario ON "public"."reservas";
--> statement-breakpoint
CREATE TRIGGER reservas_limite_diario
AFTER INSERT OR UPDATE OF data, status, pessoas ON "public"."reservas"
FOR EACH ROW EXECUTE FUNCTION "public"."reservas_validar_limite_diario"();

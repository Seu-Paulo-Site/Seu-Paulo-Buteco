CREATE FUNCTION "public"."reservas_validar_limite_diario"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.status = 'cancelada' THEN
    RETURN NULL;
  END IF;
  IF TG_OP = 'UPDATE' THEN
    IF OLD.data = NEW.data AND OLD.status <> 'cancelada' THEN
      RETURN NULL;
    END IF;
  END IF;

  -- As duas unidades disputam as mesmas vagas. Sob READ COMMITTED, a consulta
  -- seguinte ao lock já enxerga as reservas da transação que liberou o dia.
  PERFORM pg_advisory_xact_lock(hashtext(TG_TABLE_SCHEMA || '.reservas'), NEW.data - DATE '2000-01-01');
  IF (SELECT count(*) FROM "public"."reservas" WHERE data = NEW.data AND status <> 'cancelada') > 40 THEN
    RAISE EXCEPTION 'Limite diário de reservas atingido'
      USING ERRCODE = '23514', CONSTRAINT = 'reservas_limite_diario';
  END IF;
  RETURN NULL;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER reservas_limite_diario
AFTER INSERT OR UPDATE OF data, status ON "public"."reservas"
FOR EACH ROW EXECUTE FUNCTION "public"."reservas_validar_limite_diario"();

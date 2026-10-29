-- O Supabase publica o schema public numa API REST automática (papéis anon e
-- authenticated). O Seu Paulo Empresas não usa essa API: conecta direto no Postgres
-- como dono das tabelas, que não passa pelo RLS. Então: RLS ligado, nenhuma política
-- (a API não lê nem escreve nada) e sem privilégios para os papéis da API.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['empresas','usuarios','arquivos','funcionarios','convidados','pratos_do_dia',
    'confirmacoes','tablets','refeicoes','avaliacoes','fechamentos','sessoes','links','limites','auditoria']
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
  END LOOP;
  -- No Postgres local esses papéis não existem; no Supabase, sim.
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
    REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated;
    REVOKE EXECUTE ON FUNCTION unaccent_simples(text) FROM anon, authenticated;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon, authenticated;
  END IF;
END $$;

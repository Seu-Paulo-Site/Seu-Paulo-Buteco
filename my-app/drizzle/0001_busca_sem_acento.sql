-- Busca de nome no balcão sem depender de acento ("Sebastiao" acha "Sebastião").
-- Feita com translate() para não exigir a extensão unaccent (nem sempre liberada no Supabase).
CREATE OR REPLACE FUNCTION unaccent_simples(t text) RETURNS text
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT lower(translate(t,
    'áàâãäéèêëíìîïóòôõöúùûüçñÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑ',
    'aaaaaeeeeiiiiooooouuuucnAAAAAEEEEIIIIOOOOOUUUUCN'))
$$;

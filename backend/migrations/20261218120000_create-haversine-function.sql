-- Up Migration
-- Distance orthodromique en km entre deux points (rayon terrestre moyen : 6371,0088 km).
-- LEAST borne l'argument de asin : les erreurs d'arrondi peuvent le pousser à 1,0000000000000002.
CREATE FUNCTION haversine_km(
  lat1 double precision, lon1 double precision,
  lat2 double precision, lon2 double precision
) RETURNS double precision
LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE
AS $$
  SELECT 2 * 6371.0088 * asin(LEAST(1.0, sqrt(
    power(sin(radians(lat2 - lat1) / 2), 2)
    + cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lon2 - lon1) / 2), 2)
  )))
$$;

-- Pré-filtre de la recherche par rayon (boîte englobante).
CREATE INDEX communes_latitude_longitude_idx ON communes (latitude, longitude);

-- Down Migration
DROP INDEX communes_latitude_longitude_idx;
DROP FUNCTION haversine_km(double precision, double precision, double precision, double precision);
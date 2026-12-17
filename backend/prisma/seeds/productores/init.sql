-- Productores iniciales (enunciado 4.1; datos sintéticos).
-- Idempotente: MERGE por cédula. Si el productor ya existe no se modifica,
-- para no pisar datos que tesorería haya actualizado.
SET NOCOUNT ON;

MERGE [dbo].[Productor] WITH (HOLDLOCK) AS destino
USING (VALUES
    ('PR-0101', N'Ana Lucía Rueda Pinzón',     '1098765432', 'Ahorros 4521-889-2310',   N'San Vicente de Chucurí'),
    ('PR-0102', N'Ernesto Gómez Ardila',       '91234518',   'Ahorros 0388-112-4518',   N'San Vicente de Chucurí'),
    ('PR-0103', N'Rosa Elvira Vargas Díaz',    '63450937',   'Corriente 7710-045-9921', N'El Carmen de Chucurí'),
    ('PR-0104', N'Jhon Fredy Quintero Mora',   '1101203344', 'Ahorros 2290-631-0075',   N'Betulia'),
    ('PR-0105', N'María del Carmen Sanabria',  '37820116',   'Ahorros 5103-208-6644',   N'San Vicente de Chucurí'),
    ('PR-0106', N'Luis Alberto Cárdenas Ríos', '13567202',   'Corriente 3349-770-1810', N'Landázuri')
) AS origen ([codigo], [nombre], [cedula], [cuentaBancaria], [municipio])
ON destino.[cedula] = origen.[cedula]
WHEN NOT MATCHED BY TARGET THEN
    INSERT ([codigo], [nombre], [cedula], [cuentaBancaria], [municipio])
    VALUES (origen.[codigo], origen.[nombre], origen.[cedula], origen.[cuentaBancaria], origen.[municipio]);

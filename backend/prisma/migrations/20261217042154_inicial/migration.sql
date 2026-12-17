BEGIN TRY

BEGIN TRAN;

-- CreateTable
CREATE TABLE [dbo].[Productor] (
    [id] INT NOT NULL IDENTITY(1,1),
    [codigo] VARCHAR(10) NOT NULL,
    [nombre] NVARCHAR(120) NOT NULL,
    [cedula] VARCHAR(10) NOT NULL,
    [cuentaBancaria] VARCHAR(40) NOT NULL,
    [municipio] NVARCHAR(80) NOT NULL,
    CONSTRAINT [Productor_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [Productor_codigo_key] UNIQUE NONCLUSTERED ([codigo]),
    CONSTRAINT [Productor_cedula_key] UNIQUE NONCLUSTERED ([cedula])
);

-- CreateTable
CREATE TABLE [dbo].[Recepcion] (
    [id] UNIQUEIDENTIFIER NOT NULL,
    [claveIdempotencia] VARCHAR(36) NOT NULL,
    [centro] VARCHAR(10) NOT NULL,
    [operario] VARCHAR(20) NOT NULL,
    [productorId] INT NOT NULL,
    [pesoBrutoKg] DECIMAL(6,2) NOT NULL,
    [humedadPct] DECIMAL(4,1) NOT NULL,
    [pesoLiquidableKg] DECIMAL(6,2) NOT NULL,
    [precioReferenciaCopKg] INT NOT NULL,
    [valorAPagarCop] INT NOT NULL,
    [estado] VARCHAR(10) NOT NULL,
    [fechaHoraPesaje] DATETIME2 NOT NULL,
    [fechaHoraRegistro] DATETIME2 NOT NULL,
    CONSTRAINT [Recepcion_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [Recepcion_claveIdempotencia_key] UNIQUE NONCLUSTERED ([claveIdempotencia])
);

-- CreateIndex
CREATE NONCLUSTERED INDEX [Recepcion_centro_fechaHoraRegistro_idx] ON [dbo].[Recepcion]([centro], [fechaHoraRegistro] DESC);

-- CreateIndex
CREATE NONCLUSTERED INDEX [Recepcion_productorId_idx] ON [dbo].[Recepcion]([productorId]);

-- AddForeignKey
ALTER TABLE [dbo].[Recepcion] ADD CONSTRAINT [Recepcion_productorId_fkey] FOREIGN KEY ([productorId]) REFERENCES [dbo].[Productor]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- Reglas de integridad que Prisma no expresa en el schema
ALTER TABLE [dbo].[Recepcion] ADD CONSTRAINT [Recepcion_estado_check] CHECK ([estado] IN ('ACEPTADA', 'RECHAZADA'));
ALTER TABLE [dbo].[Recepcion] ADD CONSTRAINT [Recepcion_peso_check] CHECK ([pesoBrutoKg] > 0 AND [pesoBrutoKg] <= 2000 AND [pesoLiquidableKg] >= 0 AND [pesoLiquidableKg] <= [pesoBrutoKg]);
ALTER TABLE [dbo].[Recepcion] ADD CONSTRAINT [Recepcion_humedad_check] CHECK ([humedadPct] >= 0 AND [humedadPct] <= 100);
ALTER TABLE [dbo].[Recepcion] ADD CONSTRAINT [Recepcion_valor_check] CHECK ([valorAPagarCop] >= 0 AND [precioReferenciaCopKg] > 0);

-- Trazabilidad: una recepción no se modifica ni se elimina.
-- CREATE TRIGGER debe ser la primera instrucción de su lote, por eso va dentro de EXEC.
EXEC('CREATE TRIGGER [dbo].[Recepcion_inmutable] ON [dbo].[Recepcion] INSTEAD OF UPDATE, DELETE AS
BEGIN
    THROW 50001, ''Las recepciones son inmutables: no se pueden modificar ni eliminar.'', 1;
END');

COMMIT TRAN;
END TRY
BEGIN CATCH

IF @@TRANCOUNT > 0
BEGIN
    ROLLBACK TRAN;
END;
THROW

END CATCH

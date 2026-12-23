# GestionObrasSociales

Esqueleto de una aplicación web full stack:

- `BackEnd/`: API REST en ASP.NET Core 10 (controladores) con Entity Framework Core y SQL Server.
- `FrontEnd/`: aplicación Angular 22 (componentes standalone, routing, SCSS, sin SSR).

## Requisitos

| Herramienta | Versión usada |
|---|---|
| .NET SDK | 10.0 (10.0.405) |
| dotnet-ef | 10.0.16 (`dotnet tool install --global dotnet-ef --version 10.*`) |
| Node.js | 26 LTS (26.15.0) |
| Angular CLI | 22.3 (`npm install -g @angular/cli@22`) |
| SQL Server | Cualquier edición con autenticación de Windows |

## Configuración de la base de datos

La cadena de conexión `DefaultConnection` está en
`BackEnd/GestionObrasSociales.Api/appsettings.Development.json`:

```
Server=localhost\SQL2019CATEDRAL;Database=ObrasSociales;Trusted_Connection=True;TrustServerCertificate=True
```

- Apunta a la base existente **`ObrasSociales`**. La API trabaja sobre sus tablas tal como están (por ejemplo, `dbo.Beneficiarios`).
- Usa autenticación de Windows, así que no guarda contraseñas.
- Está configurada para la instancia con nombre `SQL2019CATEDRAL`. En otra PC, ajustá `Server=` a la instancia que corresponda (`localhost` si es la instancia por defecto).
- Si necesitás usuario y clave, no los pongas en el repositorio. Usá user-secrets:

  ```powershell
  cd BackEnd/GestionObrasSociales.Api
  dotnet user-secrets init
  dotnet user-secrets set "ConnectionStrings:DefaultConnection" "Server=...;Database=ObrasSociales;User Id=...;Password=...;TrustServerCertificate=True"
  ```

### Migraciones

Las tablas de `ObrasSociales` ya existen, así que se mapean con `ExcludeFromMigrations()`: las migraciones de EF
no las crean ni las modifican. Las migraciones actuales están vacías (solo actualizan el modelo de EF) y
**no se aplicaron** sobre `ObrasSociales`. Aplicarlas solo agregaría la tabla `__EFMigrationsHistory`.

Todas las tablas usadas tienen columnas sin prefijo y clave primaria `Id` (identidad). No hay claves
foráneas en la base: las referencias se controlan en
la API. Los renglones de liquidación (`LiquidacionesDetalle`) guardan el documento (`NroDoc`), el médico
(`IdMedico`), el grupo (`IdGrupo`) y el código de práctica (`IdCodigo`); los módulos de Archivos los consultan
para controlar bajas.

Si la API no puede conectar con la base, `GET /api/health` devuelve `503` con `"baseDeDatos": false`.

## Módulos

Todos los listados se ordenan con un clic en el título de la columna (otro clic invierte el sentido). Ordena la API, así que abarca
todos los registros y no solo la página visible: `orden` es la columna y `descendente=true` invierte el sentido. Sin `orden`, cada
listado usa su orden predeterminado. En la URL de la pantalla quedan como `orden` y `sentido` (`asc` o `desc`).
Un listado nuevo usa `OrdenListado` y `ColumnaOrden` (`FrontEnd/src/app/shared/orden`) y `Ordenamiento` en la API.

| Módulo | Pantalla | API |
|---|---|---|
| Archivos → Beneficiarios | `/archivos/beneficiarios` | `GET/POST /api/beneficiarios`, `GET/PUT/DELETE /api/beneficiarios/{idBeneficiario}` |

- El listado admite `busqueda` (por documento si son dígitos; si no, por nombre: cada palabra en cualquier orden), `tipo` (1 = Directo, 2 = No Directo), `obraSocial=true`, `sindicato=true` y `panteon=true` (solo adheridos; si se combinan, adheridos a todos; casillas en pantalla), `repetidos=true` (solo beneficiarios con el mismo documento o el mismo apellido y nombres que otro; casilla "Solo repetidos" en pantalla), `pagina` y `tamanioPagina` (hasta 100). Cada fila indica si su documento o su nombre se repite (`documentoRepetido`, `nombreRepetido`).
- El número de documento no se puede repetir (`409`). Se puede modificar, salvo que el beneficiario tenga liquidaciones con el documento actual (`409`).
- La baja se rechaza (`409`) si el documento figura en `LiquidacionesDetalle`.
- Modalidad (`ModalidadBeneficiario`): se elige entre Activo y Jubilado, o queda sin dato. La API rechaza otros valores (`400`).
- Adhesiones: `ObraSocial`, `Sindicato` y `Panteon` (`bit`, casillas en el formulario). Indican si el beneficiario está adherido a cada uno. Falsas por defecto; un NULL en la base se toma como falso.

| Módulo | Pantalla | API |
|---|---|---|
| Archivos → Médicos | `/archivos/medicos` | `GET/POST /api/medicos`, `GET/PUT/DELETE /api/medicos/{idMedico}` |

- El listado admite `busqueda` (por matrícula provincial o nacional si son dígitos, si no por nombre), `idEspecialidad`, `pagina` y `tamanioPagina`.
- La especialidad es obligatoria y debe existir (`GET /api/especialidades/todas` para el desplegable).
- Matrículas: el sistema original guarda `0` cuando no hay dato. La API lo devuelve como `null` y guarda `0` cuando se envía vacía. No se permiten matrículas repetidas (`409`).
- La baja se rechaza (`409`) si el médico figura en `LiquidacionesDetalle`.

| Módulo | Pantalla | API |
|---|---|---|
| Archivos → Especialidades | `/archivos/especialidades` | `GET/POST /api/especialidades`, `GET/PUT/DELETE /api/especialidades/{idEspecialidad}` |

- El listado admite `busqueda` (por nombre), `pagina` y `tamanioPagina`, y muestra cuántos médicos tiene cada especialidad.
- No se permiten nombres repetidos (`409`); el control se hace solo si el nombre cambia, porque la tabla ya tiene repetidos.
- La baja se rechaza (`409`) si algún médico tiene la especialidad.

| Módulo | Pantalla | API |
|---|---|---|
| Archivos → Grupos | `/archivos/grupos` | `GET/POST /api/grupos`, `GET/PUT/DELETE /api/grupos/{idGrupo}`, `GET /api/grupos/tipos`, `GET /api/grupos/todos` |

- El listado admite `busqueda` (por código si son dígitos, si no por nombre), `tipo`, `pagina` y `tamanioPagina`.
- Tipos admitidos: Ambulatorio, Internación y Odontología.
- Importes: en la base, el sufijo `D` corresponde a beneficiarios Directos y `M` a No Directos (`HonorariosD`, `GastosD`, `HonorariosM`, `GastosM`). Un importe vacío se guarda como `0`.
- No se permiten nombres repetidos (`409`). La baja se rechaza (`409`) si el grupo se usa en `Nomenclador` o en `LiquidacionesDetalle`.

| Módulo | Pantalla | API |
|---|---|---|
| Archivos → Nomenclador | `/archivos/nomenclador` | `GET/POST /api/nomenclador`, `GET/PUT/DELETE /api/nomenclador/{idPractica}` |

- El listado admite `busqueda` (por código si son dígitos; si no, por nombre: cada palabra en cualquier orden), `idGrupo`, `tipoPractica`, `repetidos=true` (solo prácticas con el mismo código o el mismo nombre que otra, ordenadas por nombre; casilla "Solo repetidos" en pantalla; cada fila indica qué se repite con `codigoRepetido` y `nombreRepetido`), `pagina` y `tamanioPagina`.
- Tipo de práctica obligatorio: `Medica` u `Odontologica` (se guarda sin tilde; en pantalla se muestra con tilde).
- Honorarios y gastos son **unidades**, no pesos; se guardan con hasta 2 decimales y vacío se guarda como `0`.
- La tabla tiene códigos repetidos heredados. Cada práctica se maneja por su `Id`, el listado los marca, y no se pueden crear códigos repetidos nuevos (`409`).
- La baja, o el cambio de código, se rechaza (`409`) si dejaría liquidaciones con un código que ya no está en el nomenclador. Si otra práctica tiene el mismo código, se permite.

| Módulo | Pantalla | API |
|---|---|---|
| Archivos → Prestadores | `/archivos/prestadores` | `GET/POST /api/prestadores`, `GET/PUT/DELETE /api/prestadores/{idPrestador}`, `GET /api/prestadores/todos` |

- El listado admite `busqueda` (por CUIT si son dígitos o guiones, si no por nombre), `pagina` y `tamanioPagina`, y muestra cuántas liquidaciones tiene cada prestador.
- Nombre y CUIT obligatorios. El CUIT se valida (11 dígitos y dígito verificador), se acepta con o sin guiones y se guarda como `30-12345678-9`. No se permiten CUIT repetidos (`409`).
- La baja se rechaza (`409`) si el prestador tiene liquidaciones.

| Módulo | Pantalla | API |
|---|---|---|
| Archivos → Métodos de pago | `/archivos/metodos-de-pago` | `GET/POST /api/metodos-de-pago`, `GET/PUT/DELETE /api/metodos-de-pago/{idMetodoPago}`, `GET /api/metodos-de-pago/todos` |

- Tabla `MetodosDePago` (`Id`, `Metodo`). El listado admite `busqueda` (por nombre), `pagina` y `tamanioPagina`.
- Nombre obligatorio, hasta 50 caracteres, sin repetir (`409`). No se puede dar de baja un método usado en algún detalle de liquidación o gasto compartido (`409`).

| Módulo | Pantalla | API |
|---|---|---|
| Archivos → Consultorios | `/archivos/consultorios` | `GET/POST /api/consultorios`, `GET/PUT/DELETE /api/consultorios/{idConsultorio}` |

- Tabla `Consultorios` (`Id`, `Consultorio`, `Profesional`, `Importe`). El listado admite `busqueda` (por consultorio o profesional), `pagina` y `tamanioPagina`.
- Consultorio obligatorio y profesional opcional, hasta 50 caracteres cada uno. El importe es opcional y, si se carga, mayor que cero. Un consultorio puede tener varios profesionales, pero no se repite el mismo consultorio con el mismo profesional (`409`).
- Auxiliar: `GET /api/consultorios/todos` (lista para elegir el consultorio de un servicio). No se puede dar de baja un consultorio que tenga servicios o gastos compartidos (`409`).

| Módulo | Pantalla | API |
|---|---|---|
| Archivos → Servicios | `/archivos/servicios` | `GET/POST /api/servicios`, `GET/PUT/DELETE /api/servicios/{idServicio}` |

- Tabla `Servicios` (`Id`, `Servicio`, `IdConsultorio`, `Importe`, `Cantidad`, `Total`, `Actualizacion`). El listado admite `busqueda` (por servicio, consultorio o profesional), `idConsultorio`, `pagina` y `tamanioPagina`.
- Servicio (hasta 50 caracteres), consultorio, importe (mayor que cero) y cantidad (1 a 9999) son obligatorios. El consultorio tiene que existir: no hay clave foránea en la base, la API lo verifica. Un consultorio no repite el mismo servicio (`409`).
- La API calcula **Total = Importe × Cantidad** y, en cada alta o modificación, pone en `Actualizacion` la fecha del día.

| Módulo | Pantalla | API |
|---|---|---|
| Archivos → Gastos compartidos | `/archivos/gastos-compartidos` | `GET/POST /api/gastos-compartidos`, `GET/PUT/DELETE /api/gastos-compartidos/{idGastoCompartido}`, `GET /api/gastos-compartidos/anios` |

- Tabla `GastosCompartidos` (`Id`, `FechaCobranza`, `PeriodoMes`, `PeriodoAnio`, `IdConsultorio`, `Importe`, `IdCierre`, `IdMetodoDePago`). El listado va del período más reciente al más viejo y admite `idConsultorio`, `anio`, `pagina` y `tamanioPagina`.
- Fecha de cobranza (en un alta se propone la de hoy), mes (1 a 12), año (2000 a 2100), consultorio, importe (mayor que cero) y método de pago (tiene que existir) obligatorios. En un alta, al elegir el consultorio la pantalla propone su importe (`Consultorios.Importe`), salvo que ya se haya escrito otro; en una modificación no se toca el importe guardado. El consultorio tiene que existir (no hay clave foránea en la base; la API lo verifica). No puede haber dos gastos del mismo consultorio para el mismo período (`409`).
- `IdCierre` lo asigna la API en el alta: es el registro de `Cierres` con `Activo` en verdadero (`GET /api/cierres/activo`). Tiene que haber uno solo; si no hay ninguno o hay varios, no se puede guardar (`400`). Al modificar un gasto se conserva su cierre.

| Módulo | Pantalla | API |
|---|---|---|
| Archivos → Localidades | `/archivos/localidades` | `GET/POST /api/localidades`, `GET/PUT/DELETE /api/localidades/{idLocalidad}`, `GET /api/localidades/todos` |

- Tabla `Localidades` (`Id`, `Localidad`). El listado admite `busqueda` (por nombre), `pagina` y `tamanioPagina`.
- Nombre obligatorio, hasta 50 caracteres, sin repetir (`409`). No se puede dar de baja una localidad asignada a empresas (`409`).

| Módulo | Pantalla | API |
|---|---|---|
| Archivos → Empresas | `/archivos/empresas` | `GET/POST /api/empresas`, `GET/PUT/DELETE /api/empresas/{idEmpresa}` |

- Tabla `Empresas` (`Id`, `Empresa`, `CUIT`, `Domicilio`, `Telefono`, `IdLocalidad`). El listado admite `busqueda` (por CUIT si son dígitos o guiones, si no por nombre o domicilio), `idLocalidad`, `pagina` y `tamanioPagina`.
- Nombre obligatorio. El CUIT es opcional: si se carga se valida como en Prestadores, se guarda con guiones y no se repite (`409`). La localidad es opcional y tiene que existir (no hay clave foránea en la base; la API lo verifica).

| Módulo | Pantalla | API |
|---|---|---|
| Archivos → Proveedores | `/archivos/proveedores` | `GET/POST /api/proveedores`, `GET/PUT/DELETE /api/proveedores/{idProveedor}`, `GET /api/proveedores/todos` |

- Tabla `Proveedores` (`Id`, `Proveedor`). El listado admite `busqueda` (por nombre), `pagina` y `tamanioPagina`.
- Nombre obligatorio, hasta 50 caracteres, sin repetir (`409`). Por ahora ninguna otra tabla usa los proveedores, así que la baja no tiene restricciones.

| Módulo | Pantalla | API |
|---|---|---|
| Archivos → Cuentas | `/archivos/cuentas` | `GET/POST /api/cuentas`, `GET/PUT/DELETE /api/cuentas/{idCuenta}`, `GET /api/cuentas/todas`, `GET /api/cuentas/grupos` |

- Tabla `Cuentas` (`Id`, `Cuenta`, `Grupo`). El listado admite `busqueda` (por cuenta o grupo), `grupo` (exacto), `pagina` y `tamanioPagina`.
- Cuenta obligatoria y grupo opcional (texto libre; el formulario sugiere los grupos ya usados, `GET /api/cuentas/grupos`). No se repite la misma cuenta en el mismo grupo (`409`). No se puede dar de baja una cuenta asignada a bancos (`409`).

| Módulo | Pantalla | API |
|---|---|---|
| Archivos → Familiares | `/archivos/familiares` | `GET/POST /api/familiares`, `GET/PUT/DELETE /api/familiares/{id}`, `GET /api/familiares/parentescos` |

- Tabla `Familiares` (`Id`, `IdBeneficiario`, `IdFamiliar`, `Parentesco`): vincula dos beneficiarios. `IdBeneficiario` es del que depende e `IdFamiliar` el beneficiario que es su familiar (los dos apuntan a `Beneficiarios.Id`). El listado admite `busqueda` (documento o nombre del beneficiario o del familiar), `idBeneficiario`, `pagina` y `tamanioPagina`, y devuelve nombre y documento de los dos.
- Obligatorios: beneficiario y familiar (en pantalla se buscan por apellido y nombre; tienen que existir y ser distintos). Parentesco es texto libre con sugerencias. El mismo familiar no puede cargarse dos veces para el mismo beneficiario (`409`). La baja borra solo el vínculo.
- Un beneficiario que figura en Familiares (como beneficiario o como familiar) no se puede dar de baja (`409`). La consulta del beneficiario tiene el botón **Familiares**, que abre el listado filtrado y permite dar de alta un familiar con el beneficiario ya elegido.

| Módulo | Pantalla | API |
|---|---|---|
| Archivos → Importes de suscripciones | `/archivos/importes-suscripciones` | `GET/POST /api/importes-suscripciones`, `GET/PUT/DELETE /api/importes-suscripciones/{idImporteSuscripcion}`, `GET /api/importes-suscripciones/anios`, `POST /api/importes-suscripciones/rango` |

- Tabla `ImportesSuscripciones` (`Id`, `Suscripcion`, `PeriodoAnio`, `PeriodoMes`, `Importe`). El listado admite `suscripcion`, `anio`, `orden` (`periodo`, `suscripcion` o `importe`), `descendente`, `pagina` y `tamanioPagina`; si no se indica el orden, va del período más reciente al más viejo. En pantalla se ordena con un clic en el título de la columna.
- Suscripción obligatoria: `Panteon` o `Sindicato` (en pantalla, Panteón o Sindicato). Mes (1 a 12), año (2000 a 2100) e importe (mayor que cero) obligatorios. No puede haber dos importes de la misma suscripción para el mismo período (`409`).
- En el alta se puede cargar un rango de períodos (`mesDesde`, `anioDesde`, `mesHasta`, `anioHasta`, hasta 60 meses): se genera un registro por mes, cada uno con el importe completo. Si algún período ya tiene importe de esa suscripción no se genera ninguno (`409`, con el detalle de cuáles).

| Módulo | Pantalla | API |
|---|---|---|
| Archivos → Bancos | `/archivos/bancos` | `GET/POST /api/bancos`, `GET/PUT/DELETE /api/bancos/{idBanco}` |

- Tabla `Bancos` (`Id`, `Banco`, `Sucursal`, `NroCuenta`, `IdCuenta`). El listado admite `busqueda` (por banco, sucursal, número de cuenta o cuenta), `pagina` y `tamanioPagina`.
- Banco obligatorio; sucursal, número de cuenta (texto) y cuenta opcionales. La cuenta tiene que existir en `Cuentas` (no hay clave foránea; la API lo verifica). No se repite el mismo banco con la misma sucursal y número de cuenta (`409`).

| Módulo | Pantalla | API |
|---|---|---|
| Procesos Diarios → Liquidaciones | `/procesos/liquidaciones` | `GET/POST /api/liquidaciones`, `GET/PUT/DELETE /api/liquidaciones/{idLiquidacion}`, `GET/POST /api/liquidaciones/{idLiquidacion}/renglones`, `GET/PUT/DELETE /api/liquidaciones/{idLiquidacion}/renglones/{idRenglon}` |

- Usa `Liquidaciones` (cabecera) y `LiquidacionesDetalle` (renglones). El prestador sale de `Prestadores`.
- El listado admite `busqueda` (por título), `anio`, `idPrestador`, `pagina` y `tamanioPagina`, y muestra la cantidad de renglones y el total. Auxiliares: `GET /api/liquidaciones/anios` y `/tipos` y `GET /api/prestadores/todos`.
- Cabecera: mes, año, prestador y fecha obligatorios. Si el título queda vacío se arma con el período (`Noviembre/2026`). La baja borra la liquidación con todos sus renglones, en una transacción.
- Planilla Excel: `GET /api/liquidaciones/{idLiquidacion}/excel` devuelve un `.xlsx` (botón "Descargar Excel" en la consulta y en cada fila del listado). Tiene prestador, período y CUIT arriba; las columnas TIPO, NRO DOC., APELLIDO Y NOMBRES, FECHA, CODIGO, DESCRIPCION, CANTIDAD y V. UNITARIO, en el orden de carga; y el total, que es la suma de V. UNITARIO (como la planilla que se presentaba, no cantidad × valor unitario). Se genera con el paquete ClosedXML.
- Orden de pago: `GET /api/liquidaciones/{idLiquidacion}/renglones/{idRenglon}/orden-pago` devuelve un PDF del reintegro del detalle (`409` si no tiene importe reintegrado). La emite siempre el CEC Dolores (nombre y CUIT en `appsettings.json`, sección `OrdenPago`; el prestador de la liquidación figura en los datos), con el logo `Recursos/LogoCECDolores.jpg` (si falta el archivo sale sin logo), número (el del detalle), fecha de emisión, débito a Reintegros varios y crédito al método de pago, la práctica reintegrada, el total reintegrado y lugar para firma, aclaración y documento. Al agregar un detalle se muestra un aviso modal con el mensaje, el importe y el reintegro, y el botón para descargar la orden de pago (deshabilitado si no hay reintegro); también se descarga desde el ícono de cada fila. Se genera con QuestPDF (licencia Community, configurada en `Program.cs`).
- Renglón (en pantalla, "detalle"): se cargan fecha, documento, código de práctica, médico, prestación (`AMBULATORIO`/`INTERNACION`), tipo de cálculo (1 = honorarios y gastos, 2 = solo honorarios, 3 = solo gastos), cantidad y valor unitario, y opcionalmente el número de comprobante (`NroComprobante`, entero mayor que cero), si el comprobante es parcial (`ComprobanteParcial`, casilla; falso por defecto, y un NULL en la base se toma como falso) y el importe reintegrado (`Reintegrado`, mayor que cero; no se resta del total). La API completa y copia en el renglón el beneficiario, la práctica, el grupo y los valores, para que la liquidación no cambie si después se modifican esas tablas.
- Método de pago del detalle (`IdMetodoDePago`, opcional): se relaciona con `MetodosDePago` (no hay clave foránea en la base; la API verifica que exista al guardar). Auxiliar: `GET /api/metodos-de-pago/todos`.
- Al agregar un detalle se proponen la fecha, el beneficiario, el médico, la prestación, el tipo de cálculo y el método de pago del último detalle cargado en la liquidación (el de número más alto); práctica, cantidad, valor, comprobante y reintegro quedan vacíos.
- En el formulario del detalle, el beneficiario se busca por DNI o por apellido y nombre, la práctica por código o por nombre, y el médico por apellido y nombre: con letras aparece una lista de sugerencias (usa `GET /api/beneficiarios`, `GET /api/nomenclador` y `GET /api/medicos` con `busqueda`).
- La primera columna de la tabla de detalles (N.º, `nroOrden` en la API) es el orden de carga dentro de la liquidación: empieza en 1 en cada liquidación y sigue el número de renglón; si se elimina un detalle, los posteriores se renumeran.
- La tabla de detalles se ordena con un clic en los títulos (N.º, fecha, beneficiario, práctica, médico, valor unitario o importe; otro clic invierte el sentido). El orden se hace en el navegador sobre los renglones cargados; los vacíos quedan al final.
- **Importe del renglón = Cantidad × Valor unitario.** El valor unitario tiene que ser mayor que cero (si queda vacío se usa el sugerido, que tampoco puede ser cero). El total de la liquidación es la suma de los importes.
- Valor sugerido: honorarios y/o gastos según el tipo de cálculo; cada uno es el valor por unidad del grupo (columna `D` si el beneficiario es Directo, `M` si no) por las unidades de la práctica en el nomenclador. `GET /api/liquidaciones/calculo?nroDoc=&codigo=&tipoCalculo=` lo devuelve sin guardar nada. Si el valor unitario se envía vacío, se usa el sugerido; el usuario puede cambiarlo.
- Al modificar un renglón, los valores por unidad guardados se conservan salvo que cambien el documento, el código o el tipo de cálculo.

| Módulo | Pantalla | API |
|---|---|---|
| Procesos Diarios → Cobranzas de suscripciones | `/procesos/cobranzas-suscripciones` | `GET/POST /api/cobranzas-suscripciones`, `GET/PUT/DELETE /api/cobranzas-suscripciones/{idCobranzaSuscripcion}`, `GET /api/cobranzas-suscripciones/pendientes?idBeneficiario=` |

- Tabla `CobranzasSuscripciones` (`Id` identidad y clave primaria, `FechaCobranza`, `IdSuscripcion`, `IdBeneficiario`, `IdImporteSuscripcion`, `Importe`, `IdCierre`, `IdRecibo`), un registro por período. `IdSuscripcion` no se usa (queda en `NULL`): la suscripción y el período salen de `ImportesSuscripciones`.
- `IdRecibo` agrupa los períodos que se pagan juntos. Lo genera la API al dar de alta (el último más uno, con la tabla bloqueada para que no se repita); no hay tabla de recibos. Si se da de baja el último recibo completo, su número se vuelve a usar.
- En el alta se elige el beneficiario y se marcan los períodos que tiene pendientes, uno por uno o por rango (hasta 60). `POST` recibe `fechaCobranza`, `idBeneficiario` y `periodos` (`idImporteSuscripcion`, `importe`), guarda todos o ninguno y devuelve una cobranza por período.
- Al modificar una cobranza cuyo recibo tiene otros períodos, la fecha se cambia en todo el recibo y el beneficiario no se puede cambiar (`400`). La baja es por período.
- El listado admite `busqueda` (documento si son dígitos; si no, nombre del beneficiario), `suscripcion`, `anio` (del período), `recibo`, `orden` (`recibo`, `fecha`, `beneficiario`, `suscripcion`, `periodo` o `importe`), `descendente`, `pagina` y `tamanioPagina`; si no se indica el orden, va de la cobranza más reciente a la más vieja.
- Todos los datos son obligatorios: beneficiario, suscripción y período, importe (mayor que cero) y fecha. En un alta se proponen la fecha de hoy y el importe de cada suscripción. No se controla que el beneficiario esté adherido a la suscripción.
- No se cobra dos veces la misma suscripción y período al mismo beneficiario (`409`).
- El cierre se asigna y bloquea igual que en Gastos compartidos (ver Cierres).
- No se puede dar de baja un beneficiario ni un importe de suscripción que tenga cobranzas (`409`).

| Módulo | Pantalla | API |
|---|---|---|
| Procesos Diarios → Cierres | `/procesos/cierres` | `GET/POST /api/cierres`, `POST /api/cierres/{idCierre}/cerrar`, `GET /api/cierres/activo` |

- Tabla `Cierres` (`Id`, `FechaApertura`, `FechaCierre`, `Cerrado`, `Activo`). El listado va del más nuevo al más viejo y muestra cuántos gastos compartidos y cobranzas (y sus totales) y detalles de liquidaciones tiene cada uno.
- Hay un solo cierre activo: la API lo asigna (`IdCierre`) a los gastos compartidos, las cobranzas de suscripciones y los detalles de liquidaciones nuevos. Sin un cierre activo no se pueden cargar (`400`).
- Abrir un cierre (`POST /api/cierres`) cierra el que estaba activo. También se puede cerrar sin abrir otro. Un cierre cerrado no se vuelve a abrir.
- Los gastos compartidos, las cobranzas y los detalles de liquidaciones de un cierre cerrado no se pueden modificar ni dar de baja (`409`). Tampoco se puede dar de baja una liquidación que tenga algún detalle de un cierre cerrado.
- Los detalles de liquidaciones anteriores a los cierres quedan sin cierre (`NULL`), aunque se modifiquen, y no se bloquean.

## Ejecutar

**Backend** (http://localhost:5116):

```powershell
cd BackEnd/GestionObrasSociales.Api
dotnet run --launch-profile http
```

- Health check: http://localhost:5116/api/health
- Swagger UI (solo en desarrollo): http://localhost:5116/swagger

**Frontend** (http://localhost:4200):

```powershell
cd FrontEnd
npm install
npm start
```

La URL de la API se configura en `FrontEnd/src/environments/`.

## Compilar

```powershell
dotnet build BackEnd/GestionObrasSociales.slnx
cd FrontEnd; npm run build
```

> En PowerShell, si `npm` o `ng` fallan por la política de ejecución de scripts, usá `npm.cmd` y `ng.cmd`.

## Pruebas

**Unitarias** (Vitest, archivos `src/**/*.spec.ts`):

```powershell
cd FrontEnd; npx ng test --watch=false
```

**End-to-end** (Playwright, carpeta `FrontEnd/e2e`, archivos `*.e2e.ts`): abren la app en Chromium y la recorren
como un usuario (menú, listados, formularios, diálogos de confirmación).

```powershell
cd FrontEnd
npx playwright install chromium   # solo la primera vez
npm run e2e                       # ejecuta todas
npm run e2e:ui                    # las muestra paso a paso en la interfaz de Playwright
npx playwright show-report        # informe HTML de la última ejecución
```

- **Simulan la API** (`e2e/api-simulada.ts`): no hace falta levantar el backend y **no escriben nada en la base de datos**
  (que es la misma que usa la versión publicada). Cada prueba define qué responde la API y verifica qué le mandó la app.
- Usan el `ng serve` de http://localhost:4200 si ya está corriendo; si no, lo levantan solas.
- Cubren: orden y navegación del menú, Importes de suscripciones (listado, filtros, validaciones, alta, período repetido),
  Familiares (alta con los dos buscadores, validaciones, botón X, acceso desde el beneficiario, baja con confirmación)
  y la modalidad y adhesiones de Beneficiarios.
- Si una falla, en `FrontEnd/test-results` quedan la captura de pantalla y la traza (`npx playwright show-trace …`).

## Publicar para usar con un acceso directo

Desde la raíz del repositorio, en una consola (`cmd`):

```
publicar.cmd
```

- Compila el frontend en modo producción y publica la API en `C:\GestionObrasSociales` (otra carpeta: `publicar.cmd D:\Carpeta`). La API sirve también las pantallas, desde `wwwroot`, en http://localhost:5200 (configurado en `appsettings.Production.json`, que tiene la cadena de conexión con autenticación de Windows, sin contraseñas).
- Copia `Publicacion\Iniciar.cmd` y el ícono, y crea en el escritorio el acceso directo **Gestión de Obras Sociales** (con `Publicacion\crear-acceso-directo.vbs`).
- El acceso directo levanta la aplicación en una ventana minimizada, "Gestion de Obras Sociales - no cerrar esta ventana", y abre el navegador. Si la aplicación ya estaba corriendo, solo abre el navegador. Cerrar esa ventana detiene la aplicación.
- Volver a ejecutar `publicar.cmd` después de cada cambio: detiene la versión publicada si está corriendo y la reemplaza. No toca la base de datos ni aplica migraciones.
- Es un `.cmd` y no un script de PowerShell porque en esta computadora la directiva de grupo solo permite ejecutar scripts `.ps1` firmados.
- La versión publicada usa el puerto 5200 y la de desarrollo el 5116, así que pueden correr a la vez. Fuera de desarrollo no se publica Swagger.

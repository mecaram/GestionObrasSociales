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
la API. `LiquidacionesDetalle` solo se consulta para controlar bajas; guarda el documento (`NroDoc`), el médico
(`IdMedico`), el grupo (`IdGrupo`) y el código de práctica (`IdCodigo`).

Si la API no puede conectar con la base, `GET /api/health` devuelve `503` con `"baseDeDatos": false`.

## Módulos

| Módulo | Pantalla | API |
|---|---|---|
| Archivos → Beneficiarios | `/archivos/beneficiarios` | `GET/POST /api/beneficiarios`, `GET/PUT/DELETE /api/beneficiarios/{idBeneficiario}` |

- El listado admite `busqueda` (por documento si son dígitos, si no por nombre), `tipo` (1 = Directo, 2 = No Directo), `pagina` y `tamanioPagina` (hasta 100).
- El número de documento no se puede repetir (`409`). Se puede modificar, salvo que el beneficiario tenga liquidaciones con el documento actual (`409`).
- La baja se rechaza (`409`) si el documento figura en `LiquidacionesDetalle`.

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

- El listado admite `busqueda` (por código si son dígitos, si no por nombre), `idGrupo`, `repetidos=true` (solo códigos repetidos), `pagina` y `tamanioPagina`.
- Honorarios y gastos son **unidades**, no pesos; se guardan con hasta 2 decimales y vacío se guarda como `0`.
- La tabla tiene códigos repetidos heredados. Cada práctica se maneja por su `Id`, el listado los marca, y no se pueden crear códigos repetidos nuevos (`409`).
- La baja, o el cambio de código, se rechaza (`409`) si dejaría liquidaciones con un código que ya no está en el nomenclador. Si otra práctica tiene el mismo código, se permite.

| Módulo | Pantalla | API |
|---|---|---|
| Archivos → Nomenclador Odontológico | `/archivos/nomenclador-odontologico` | `GET/POST /api/nomenclador-odontologico`, `GET/PUT/DELETE /api/nomenclador-odontologico/{idPractica}` |

- El listado admite `busqueda` (por código si son dígitos, si no por nombre), `pagina` y `tamanioPagina`.
- `Total` (Arancel + Diferenciado) y `Fecha` (última modificación) los calcula la API al guardar.
- No se permiten códigos repetidos (`409`). La baja no tiene control de movimientos: no hay tablas de liquidaciones odontológicas.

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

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
Server=localhost\SQL2019CATEDRAL;Database=GestionObrasSociales;Trusted_Connection=True;TrustServerCertificate=True
```

- Usa autenticación de Windows, así que no guarda contraseñas.
- Está configurada para la instancia con nombre `SQL2019CATEDRAL`. En otra PC, ajustá `Server=` a la instancia que corresponda (`localhost` si es la instancia por defecto).
- Si necesitás usuario y clave, no los pongas en el repositorio. Usá user-secrets:

  ```powershell
  cd BackEnd/GestionObrasSociales.Api
  dotnet user-secrets init
  dotnet user-secrets set "ConnectionStrings:DefaultConnection" "Server=...;Database=GestionObrasSociales;User Id=...;Password=...;TrustServerCertificate=True"
  ```

Para crear la base, aplicá la migración inicial (vacía):

```powershell
cd BackEnd/GestionObrasSociales.Api
dotnet ef database update
```

Mientras la base no exista, `GET /api/health` devuelve `503` con `"baseDeDatos": false`.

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

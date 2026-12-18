' Crea en el escritorio el acceso directo a Gestion de Obras Sociales. Lo usa publicar.cmd.
' Uso: cscript //nologo crear-acceso-directo.vbs <carpeta publicada>
Option Explicit
Dim destino, shell, escritorio, nombre, atajo
destino = WScript.Arguments(0)
Set shell = CreateObject("WScript.Shell")
escritorio = shell.SpecialFolders("Desktop")
nombre = "Gesti" & ChrW(243) & "n de Obras Sociales"
Set atajo = shell.CreateShortcut(escritorio & "\" & nombre & ".lnk")
atajo.TargetPath = destino & "\Iniciar.cmd"
atajo.WorkingDirectory = destino
atajo.IconLocation = destino & "\GestionObrasSociales.ico,0"
atajo.WindowStyle = 7
atajo.Description = "Abre " & nombre & " (http://localhost:5200)"
atajo.Save
WScript.Echo escritorio & "\" & nombre & ".lnk"

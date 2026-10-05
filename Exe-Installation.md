Installation Command 
|
|
|
Remove-Item -Recurse -Force dist-electron -ErrorAction SilentlyContinue
|
|
npm.cmd run dist
|
|
Get-Process 'Sky Heaven Admin','electron' -ErrorAction SilentlyContinue | Stop-Process -Force
Remove-Item -Recurse -Force dist-electron\win-unpacked -ErrorAction SilentlyContinue
Remove-Item Env:\ELECTRON_RUN_AS_NODE -ErrorAction SilentlyContinue
npx electron-builder --win nsis

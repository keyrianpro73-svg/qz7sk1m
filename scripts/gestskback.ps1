# gestskback.bat list | stats | show SKXXXX | create | rename SKXXXX "nom" | suspend SKXXXX | activate SKXXXX | delete SKXXXX --confirm | export | restore fichier.json
param($cmd='list',$code,$extra)
$base='https://qz7sk1m.netlify.app/api/GestskBack'
$user='Acc'+[char]0xE8+'s API for Windows'
$file="$env:APPDATA\gestskback.secret"   # mot de passe chiffre pour ce compte Windows (DPAPI)
[Net.ServicePointManager]::SecurityProtocol='Tls12'
function Call($path,$method='GET',$body){
  $a=@{Uri="$base/$path";Method=$method;Headers=$script:h}
  if($body){$a.Body=[Text.Encoding]::UTF8.GetBytes($body);$a.ContentType='application/json'}
  Invoke-RestMethod @a }
try{
  if(!(Test-Path $file)){Read-Host 'Mot de passe API' -AsSecureString | ConvertFrom-SecureString | Set-Content $file}
  $sec=Get-Content $file | ConvertTo-SecureString
  $pwd2=(New-Object Net.NetworkCredential('',$sec)).Password
  $script:h=@{}
  $h.Authorization='Bearer '+(Call 'auth' 'POST' (@{user=$user;password=$pwd2}|ConvertTo-Json)).token
  $r=switch($cmd){
    'list'{(Call 'codes').codes}
    'stats'{Call 'statistics'}
    'show'{Call "codes/$code"}
    'create'{Call 'codes' 'POST' '{}'}
    'rename'{Call "codes/$code" 'PATCH' (@{nom=$extra}|ConvertTo-Json)}
    'suspend'{Call "codes/$code" 'PATCH' '{"etat":"suspendu"}'}
    'activate'{Call "codes/$code" 'PATCH' '{"etat":"actif"}'}
    'delete'{if($extra -ne '--confirm'){throw 'Ajoute --confirm pour supprimer.'};Call "codes/${code}?confirm=$code" 'DELETE'}
    'export'{$f="sauvegarde-$(Get-Date -f yyyyMMdd-HHmm).json";Invoke-WebRequest "$base/export" -Headers $h -OutFile $f -UseBasicParsing;"Sauvegarde : $f"}
    'restore'{
      if(!$code -or !(Test-Path $code)){throw 'Fichier introuvable.'}
      if((Get-Item $code).Length -gt 5MB){throw 'Fichier trop gros (5 Mo maximum).'}
      $t=Get-Content $code -Raw -Encoding UTF8
      $j=$t|ConvertFrom-Json
      if(!$j.signature){throw 'Ce fichier n''est pas une sauvegarde GestskBack.'}
      Call 'restore' 'POST' $t}
    default{throw "Commande inconnue : $cmd"}
  }
  $r | ConvertTo-Json -Depth 30
}catch{Write-Host "Erreur : $($_.Exception.Message) $($_.ErrorDetails.Message)";$fail=1}
finally{if($script:h.Authorization){try{Call 'logout' 'POST' | Out-Null}catch{}}}
if($fail){exit 1}

const {execFile}=require('node:child_process');
const path=require('node:path');
const run=require('node:util').promisify(execFile);
// Only dates and counts leave the renderer. Windows owns delivery after exit.
const script=`
$ErrorActionPreference='Stop'
$n=[Windows.UI.Notifications.ToastNotificationManager,Windows.UI.Notifications,ContentType=WindowsRuntime]::CreateToastNotifier('org.castellanis.quaderno')
$plan=ConvertFrom-Json $env:QUADERNO_PLAN
$pending=@{}
foreach($row in $plan.rows){
  $at=[DateTimeOffset]::FromUnixTimeMilliseconds([long]$row.at)
  if($at -le [DateTimeOffset]::Now){continue}
  $id='Q'+$at.ToLocalTime().ToString('yyyyMMdd')
  $body=if($plan.en){'Due tomorrow: '}else{'Impegni di domani: '}
  $doc=[Windows.Data.Xml.Dom.XmlDocument,Windows.Data.Xml.Dom.XmlDocument,ContentType=WindowsRuntime]::new()
  $doc.LoadXml('<toast><visual><binding template="ToastGeneric"><text>Quaderno</text><text>'+$body+$row.count+'</text></binding></visual></toast>')
  $t=[Windows.UI.Notifications.ScheduledToastNotification,Windows.UI.Notifications,ContentType=WindowsRuntime]::new($doc,$at)
  $t.Id=$id
  $pending[$id]=$t
}
foreach($item in $n.GetScheduledToastNotifications()){
  if($item.Id -notmatch '^Q[0-9]{8}$'){continue}
  $next=$pending[$item.Id]
  if($next -and $next.DeliveryTime -eq $item.DeliveryTime -and $next.Content.GetXml() -eq $item.Content.GetXml()){
    $pending.Remove($item.Id)
  }else{$n.RemoveFromSchedule($item)}
}
foreach($toast in $pending.Values){$n.AddToSchedule($toast)}
`;
let queue=Promise.resolve();
module.exports=function schedule(rows,en){
  if(!Array.isArray(rows)||rows.length>128||rows.some(r=>!Number.isSafeInteger(r.at)||!Number.isSafeInteger(r.count)||r.count<1))throw Error('Invalid reminders');
  const plan=JSON.stringify({rows:rows.map(({at,count})=>({at,count})),en:!!en});
  const exe=path.join(process.env.SystemRoot,'System32/WindowsPowerShell/v1.0/powershell.exe');
  queue=queue.catch(()=>{}).then(()=>run(exe,['-NoProfile','-NonInteractive','-Command',script],
    {windowsHide:true,timeout:15000,env:{...process.env,QUADERNO_PLAN:plan}}));
  return queue;
};

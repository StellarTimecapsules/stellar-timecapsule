const actions = [["Create capsule","create_capsule",["Recipient:address","Amount:i128","Unlock UTC:date","Title:string","Public message:string"],["wallet",0,"asset",1,2,3,4]],["Claim capsule","open_capsule",["Capsule ID:u64"],[0,"wallet"]],["Refund capsule","cancel_capsule",["Capsule ID:u64"],[0,"wallet"]],["Read capsule","get_capsule",["Capsule ID:u64"],[0],true]];
import {Address,Asset,BASE_FEE,Contract,Networks,StrKey,TransactionBuilder,nativeToScVal,rpc,scValToNative} from "@stellar/stellar-sdk";
import {getAddress,getNetworkDetails,requestAccess,signTransaction} from "@stellar/freighter-api";
const server = new rpc.Server("https://soroban-testnet.stellar.org");
const networkPassphrase = Networks.TESTNET;
const asset = Asset.native().contractId(networkPassphrase);
const el = id => document.getElementById(id);
let wallet = "", pending = "", busy = false;
const show = value => { el("result").textContent = typeof value === "string" ? value : JSON.stringify(value, (_,v)=>typeof v==="bigint"?v.toString():v,2); };
async function run(fn) {
  if (busy) return;
  busy = true;
  document.querySelectorAll("button").forEach(b=>b.disabled=true);
  try { await fn(); } catch(e) { show(String(e.message || e)); }
  finally { busy=false; document.querySelectorAll("button").forEach(b=>b.disabled=false); }
}
async function checkWallet() {
  const network=await getNetworkDetails(), account=await getAddress();
  if(network.error || network.networkPassphrase!==networkPassphrase) throw Error("Switch Freighter to Stellar Testnet.");
  if(account.error || account.address!==wallet || !StrKey.isValidEd25519PublicKey(wallet)) throw Error("Connect or reconnect your wallet.");
}
el("connect").onclick=()=>run(async()=>{
  const r=await requestAccess();
  if(r.error || !r.address) throw Error("Wallet access denied.");
  wallet=r.address;
  try{await checkWallet();}catch(e){wallet="";el("wallet").textContent="Not connected";throw e;}
  el("wallet").textContent=wallet;show("Connected to Testnet. Fund your account with test XLM.");
});
function convert(type,value){
  value=value.trim();
  if(type==="address") return new Address(value).toScVal();
  if(type==="date"){
    const time=Math.floor(Date.parse(value+"Z")/1000);
    if(!Number.isSafeInteger(time)||time<=Date.now()/1000)throw Error("Choose a future UTC date.");
    return nativeToScVal(BigInt(time),{type:"u64"});
  }
  if(["i128","u64","u32"].includes(type)){
    if(!/^\d+$/.test(value))throw Error("Enter a whole nonnegative integer.");
    const n=BigInt(value), max=(1n<<BigInt(type==="i128"?127:type==="u64"?64:32))-1n;
    if(n>max||(type==="i128"&&n===0n))throw Error("Integer out of range.");
    return nativeToScVal(type==="u32"?Number(n):n,{type});
  }
  if(type==="symbol"&&!/^[A-Za-z0-9_]{1,32}$/.test(value))throw Error("Invalid symbol.");
  return nativeToScVal(value,{type});
}
async function poll(hash){
  for(let i=0;i<30;i++){
    const r=await server.getTransaction(hash);
    if(r.status==="SUCCESS"){if(pending===hash)pending="";show({status:r.status,hash,ledger:r.ledger,result:r.returnValue?scValToNative(r.returnValue):null,explorer:"https://stellar.expert/explorer/testnet/tx/"+hash});return;}
    if(r.status==="FAILED"){if(pending===hash)pending="";throw Error("Transaction failed: "+hash);}
    await new Promise(resolve=>setTimeout(resolve,2000));
  }
  show("Confirmation unknown. Check this hash before retrying: "+hash);
}
el("check").onclick=()=>run(async()=>{
  const hash=el("hash").value.trim().toLowerCase();
  if(!/^[a-f0-9]{64}$/.test(hash))throw Error("Enter a valid transaction hash.");
  await poll(hash);
});
async function invoke(method,args,read){
  if(pending&&!read)throw Error("Check pending transaction before submitting another.");
  await checkWallet();
  const id=el("contract").value.trim();
  if(!StrKey.isValidContract(id))throw Error("Enter a deployed testnet contract ID.");
  const tx=new TransactionBuilder(await server.getAccount(wallet),{fee:BASE_FEE,networkPassphrase}).addOperation(new Contract(id).call(method,...args)).setTimeout(120).build();
  if(read){
    const r=await server.simulateTransaction(tx);
    if(!rpc.Api.isSimulationSuccess(r)||!r.result)throw Error("Read simulation failed.");
    show({status:"Read simulation",result:scValToNative(r.result.retval)});return;
  }
  const prepared=await server.prepareTransaction(tx);
  if(BigInt(prepared.fee)>10000000n)throw Error("Fee exceeds 1 test XLM.");
  await checkWallet();
  const r=await signTransaction(prepared.toXDR(),{networkPassphrase,address:wallet});
  if(r.error||!r.signedTxXdr)throw Error("Signing declined or failed.");
  const signed=TransactionBuilder.fromXDR(r.signedTxXdr,networkPassphrase);
  const hash=signed.hash().toString("hex");
  pending=hash;el("hash").value=hash;show("Submitting "+hash);
  const sent=await server.sendTransaction(signed);
  if(["ERROR","TRY_AGAIN_LATER"].includes(sent.status)){pending="";throw Error("Submission rejected: "+sent.status);}
  await poll(hash);
}
el("asset").textContent=asset;
el("contract").value=import.meta.env.VITE_CONTRACT_ID||"";
for(const [title,method,fields,order,read] of actions){
  const form=document.createElement("form"), heading=document.createElement("h2");
  heading.textContent=title;form.append(heading);
  const inputs=fields.map(field=>{
    const [name,type]=field.split(":");
    const label=document.createElement("label"),input=document.createElement("input");
    label.textContent=name;input.type=type==="date"?"datetime-local":"text";input.required=true;input.maxLength=512;
    if(type==="symbol")input.value="WEEKLY";
    label.append(input);form.append(label);return [type,input];
  });
  const button=document.createElement("button");button.textContent=read?"Read from testnet":"Review and sign in Freighter";form.append(button);
  form.onsubmit=e=>{e.preventDefault();void run(async()=>{
    const args=order.map(v=>v==="wallet"||v==="asset"?new Address(v==="wallet"?wallet:asset).toScVal():convert(inputs[v][0],inputs[v][1].value));
    await invoke(method,args,Boolean(read));
  });};
  el("actions").append(form);
}

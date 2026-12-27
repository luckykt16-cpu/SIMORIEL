(()=>{
 const $=id=>document.getElementById(id)
 const form=document.querySelector('form'),button=form.querySelector('.action'),password=$('pass'),note=$('note')
 let register=false
 function reveal(show){
  password.type=show?'text':'password'
  $('eye').setAttribute('aria-label',show?'Hide password':'Show password')
  $('eye').setAttribute('aria-pressed',String(show))
 }
 $('eye').onclick=()=>reveal(password.type==='password')
 $('mode').onclick=()=>{
  register=!register
  $('title').textContent=register?'Create account':'Welcome back'
  $('intro').textContent=register?'Set up a private workspace for your agents.':'Sign in to continue testing your AI agents.'
  $('submit').textContent=register?'Create account':'Sign in'
  $('question').textContent=register?'Already registered?':'New to SIMORIEL?'
  $('mode').textContent=register?'Sign in':'Create account'
  password.autocomplete=register?'new-password':'current-password'
  note.textContent=''
  $('repeat').hidden=!register
  $('confirm').disabled=!register
  $('confirm').required=register
  $('confirm').value=''
  $('confirm').setCustomValidity('')
  password.minLength=register?15:1
  password.value='';reveal(false);$('name').focus()
 }
 form.onsubmit=async e=>{
  e.preventDefault()
  if(button.disabled)return
  const owner_code=$('claim').open?$('owner').value.trim():''
  const dataIn={email:$('name').value.trim(),password:password.value,owner_code}
  if(register)dataIn.confirm=$('confirm').value
  button.disabled=$('mode').disabled=true
  note.textContent=register?'Creating account…':'Signing in…'
  try{
   const r=await fetch('/login?register='+register,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(dataIn)})
   const data=await r.json()
   if(r.ok&&data.ok){form.reset();location.replace('/studio/index.html');return}
   note.textContent=typeof data.detail==='string'?data.detail:'Check your email and password.'
   password.focus()
  }catch{note.textContent='Could not reach SIMORIEL. Please try again.'}
  button.disabled=$('mode').disabled=false
 }
 fetch('/account-mode',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error();return r.json()}).then(data=>{
  $('claim').hidden=!data.claim
  $('mode').disabled=false
  button.disabled=false
 }).catch(()=>{note.textContent='Cannot check account settings. Reload to try again.'})
 function validate(){
  $('confirm').setCustomValidity(register&&$('confirm').value!==password.value?'Passwords do not match.':'')
  if(register){
   const n=Array.from(password.value.trim()).length
   $('policy').textContent=n>=15&&new Set(password.value).size>=6?'Length and variety requirements met.':'Use 15–128 characters and at least six different characters.'
  }
 }
 password.oninput=$('confirm').oninput=validate
})()

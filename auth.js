(()=> {
  const cfg=window.CBT_CONFIG||{};
  const valid=cfg.SUPABASE_URL&&cfg.SUPABASE_ANON_KEY&&!cfg.SUPABASE_URL.includes("YOUR-PROJECT")&&!cfg.SUPABASE_ANON_KEY.includes("YOUR_");
  const main=document.querySelector("main");
  if(!main)return;
  main.classList.add("hidden");
  const root=document.createElement("main");root.id="authRoot";root.style.maxWidth="680px";
  root.innerHTML='<section class="panel"><h2>회원 로그인</h2><p class="muted">초대 신청 후 관리자의 승인을 받아야 CBT에 입장할 수 있습니다.</p><div id="authNotice" class="muted"></div><div class="field"><label>이메일</label><input id="authEmail" type="email" autocomplete="email" placeholder="이메일 주소"></div><div class="field"><label>비밀번호</label><input id="authPassword" type="password" autocomplete="current-password" placeholder="비밀번호 (8자 이상)"></div><div class="field" id="nameField"><label>이름</label><input id="authName" placeholder="이름 또는 별칭"></div><div class="row"><button id="signIn">로그인</button><button class="secondary" id="signUp">초대 신청</button></div><div class="row" style="margin-top:18px"><button class="secondary hidden" id="signOut">로그아웃</button></div></section>';
  document.body.insertBefore(root,main);
  const note=(s)=>document.querySelector("#authNotice").textContent=s;
  if(!valid){note("인증 서버 설정이 필요합니다. 저장소의 config.js에 Supabase Project URL과 anon public key를 입력하고, supabase/schema.sql을 Supabase SQL Editor에서 실행해야 승인·로그인이 작동합니다. 현재 CBT는 설정 전까지 잠금 상태입니다.");return;}
  const load=()=>new Promise((resolve,reject)=>{if(window.supabase){resolve();return}const sc=document.createElement("script");sc.src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";sc.onload=resolve;sc.onerror=reject;document.head.append(sc)});
  load().then(async()=>{
    const client=window.supabase.createClient(cfg.SUPABASE_URL,cfg.SUPABASE_ANON_KEY);
    const $=s=>root.querySelector(s);
    async function enter(user){
      const {data,error}=await client.from("cbt_profiles").select("*").eq("user_id",user.id).single();
      if(error||!data){note("회원 정보 확인에 실패했습니다. 관리자에게 문의하세요.");await client.auth.signOut();return}
      if(data.status!=="approved"){const msg={pending:"가입 신청이 접수되었습니다. 관리자 승인 후 로그인할 수 있습니다.",rejected:"가입 신청이 반려되었습니다. 관리자에게 문의하세요.",blocked:"접근이 차단된 계정입니다."};note(msg[data.status]||"승인되지 않은 계정입니다.");await client.auth.signOut();return}
      root.classList.add("hidden");main.classList.remove("hidden");
      const previousBar=main.querySelector("#sessionBar");if(previousBar)previousBar.remove();const top=document.createElement("div");top.id="sessionBar";top.className="row";top.style.justifyContent="flex-end";top.style.marginBottom="12px";
      const info=document.createElement("span");info.className="muted";info.textContent=(data.display_name||data.email)+" 로그인됨";top.append(info);
      const out=document.createElement("button");out.className="secondary";out.textContent="로그아웃";out.onclick=async()=>{await client.auth.signOut();location.reload()};top.append(out);main.prepend(top);
      if(data.role==="admin")admin();
    }
    async function admin(){
      let p=main.querySelector("#adminPanel");
      if(!p){
        p=document.createElement("section");
        p.id="adminPanel";
        p.className="panel";
        p.style.display="block";p.style.visibility="visible";p.style.marginBottom="20px";
        p.innerHTML="<h2>관리자 · 회원 승인 관리</h2><p class='muted'>승인 대기 중인 회원만 이 목록에 표시됩니다. 승인된 회원은 관리자 설정에서 확인할 수 있습니다.</p><div class='row' style='margin-bottom:12px'><button type='button' id='refreshMembers' class='secondary'>목록 새로고침</button><button type='button' id='openAdminSettings' class='secondary'>관리자 설정</button></div><div id='pendingList'></div><div id='adminSettings' class='reviewitem' style='display:none;margin-top:16px'><h3>관리자 설정 · 승인된 회원</h3><p class='muted'>승인된 회원 이메일은 이곳에서만 확인할 수 있습니다.</p><div id='approvedMembersList'></div></div><hr style='border:0;border-top:1px solid #e5eaf2;margin:24px 0'><h2>회원 메시지함</h2><p class='muted'>회원들이 보낸 문제 오류·정답 및 해설 수정·기능 제안입니다.</p><div class='row' style='margin-bottom:12px'><button type='button' id='refreshFeedback' class='secondary'>메시지 새로고침</button></div><div id='adminFeedbackList'></div>";
        main.prepend(p);
      }
      p.classList.remove("hidden");p.style.display="block";p.style.visibility="visible";
      const {data,error}=await client.from("cbt_profiles").select("*").order("created_at",{ascending:true});
      const list=p.querySelector("#pendingList");
      if(error){list.textContent="회원 목록을 불러오지 못했습니다: "+error.message+" (관리자 권한/RLS 설정을 확인해야 합니다.)";return}
      list.replaceChildren();
      const pendingMembers=data.filter(row=>row.status!=="approved");
      pendingMembers.forEach(row=>{
        const item=document.createElement("div");item.className="reviewitem";
        const label=document.createElement("b");label.textContent=(row.display_name||"(이름 없음)")+" · "+row.email+" · "+row.status;item.append(label);
        if(row.role!=="admin"){
          const controls=document.createElement("div");controls.className="row";controls.style.marginTop="8px";
          [["approved","승인"],["rejected","반려"],["blocked","차단"],["pending","승인 취소"]].forEach(([status,text])=>{
            const b=document.createElement("button");
            b.type="button";b.className=status==="approved"?"":"secondary";b.textContent=text;
            b.onclick=async()=>{
              if(!confirm((row.email||"이 회원")+" 계정을 "+text+" 처리할까요?"))return;
              b.disabled=true;b.textContent="처리 중...";
              try{
                const {data:{user},error:authError}=await client.auth.getUser();
                if(authError||!user)throw new Error("관리자 로그인 세션이 없습니다. 다시 로그인해 주세요.");
                const {data:updated,error}=await client.from("cbt_profiles")
                  .update({status,updated_at:new Date().toISOString()})
                  .eq("user_id",row.user_id).select("user_id,status").maybeSingle();
                if(error)throw error;
                if(!updated)throw new Error("변경된 회원이 없습니다. 관리자 권한 또는 RLS 정책을 확인하세요.");
                alert((row.email||"회원")+" 상태가 "+status+"로 변경됐습니다.");
                await admin();
              }catch(err){
                alert("승인 처리 실패: "+(err?.message||String(err)));
                b.disabled=false;b.textContent=text;
              }
            };
            controls.append(b);
          });
          item.append(controls);
        }list.append(item);
      });
      const refresh=p.querySelector("#refreshMembers");
      if(refresh) refresh.onclick=admin;
      if(!pendingMembers.length){const empty=document.createElement("p");empty.className="muted";empty.textContent="승인 대기 중인 회원이 없습니다.";list.append(empty);}
      
      const settings=p.querySelector("#adminSettings");
      if(settings && !p.querySelector("#addMemberForm")){
        const form=document.createElement("div");
        form.id="addMemberForm"; form.className="reviewitem"; form.style.marginBottom="16px";
        form.innerHTML="<h3>사이트에서 회원 추가</h3><label for='newMemberEmail'>이메일</label><input id='newMemberEmail' type='email' placeholder='member@example.com'><label for='newMemberName'>이름</label><input id='newMemberName' placeholder='회원 이름'><label for='newMemberPassword'>임시 비밀번호 (8자 이상)</label><input id='newMemberPassword' type='password' placeholder='임시 비밀번호'><button type='button' id='createMemberButton'>회원 추가 및 승인</button><p id='createMemberNotice' class='muted' aria-live='polite'></p>";
        settings.prepend(form);
        form.querySelector("#createMemberButton").onclick=async()=>{
          const email=form.querySelector("#newMemberEmail").value.trim();
          const display_name=form.querySelector("#newMemberName").value.trim();
          const password=form.querySelector("#newMemberPassword").value;
          const notice=form.querySelector("#createMemberNotice");
          const button=form.querySelector("#createMemberButton");
          if(!email || password.length<8){notice.textContent="이메일과 8자 이상의 비밀번호를 입력해주세요.";return}
          if(!confirm(email+" 회원을 생성하고 즉시 승인할까요?"))return;
          button.disabled=true;notice.textContent="추가 중...";
          try{
            const {data:{user:currentUser},error:sessionError}=await client.auth.getUser();
            if(sessionError||!currentUser)throw new Error("관리자 로그인이 필요합니다. 로그아웃 후 다시 로그인해 주세요.");
            const {data:result,error:functionError}=await client.functions.invoke("admin-create-member",{
              body:{email,password,display_name}
            });
            if(functionError){
              let detail=functionError.message||"회원 추가 함수 호출에 실패했습니다.";
              try{
                const context=functionError.context;
                if(context && typeof context.json==="function"){
                  const payload=await context.json();
                  detail=payload.error||payload.message||detail;
                }
              }catch(_){}
              throw new Error(detail);
            }
            if(!result?.success)throw new Error(result?.error||"회원 생성 결과를 확인하지 못했습니다.");
            notice.textContent="회원 생성 및 승인 완료: "+result.email;
            form.querySelector("#newMemberEmail").value="";
            form.querySelector("#newMemberName").value="";
            form.querySelector("#newMemberPassword").value="";
            await admin();
            const current=main.querySelector("#adminSettings");
            if(current)current.style.display="block";
          }catch(error){notice.textContent="추가 실패: "+(error.message||String(error))}
          finally{button.disabled=false}
        };
      }

      const settingsButton=p.querySelector("#openAdminSettings");
      if(settingsButton)settingsButton.onclick=()=>{
        const opening=settings.style.display==="none";settings.style.display=opening?"block":"none";
        if(opening){
          const approvedBox=p.querySelector("#approvedMembersList");approvedBox.replaceChildren();
          const approvedMembers=data.filter(row=>row.status==="approved");
          if(!approvedMembers.length)approvedBox.textContent="승인된 회원이 없습니다.";
          approvedMembers.forEach(row=>{
            const item=document.createElement("div");item.className="row";item.style.justifyContent="space-between";item.style.padding="8px 0";
            const label=document.createElement("span");label.textContent=(row.display_name||"이름 없음")+" · "+row.email;item.append(label);
            const revoke=document.createElement("button");revoke.type="button";revoke.className="secondary";revoke.textContent="승인 취소";
            revoke.onclick=async()=>{if(!confirm((row.email||"회원")+"의 승인을 취소할까요?"))return;revoke.disabled=true;try{const {data:updated,error}=await client.from("cbt_profiles").update({status:"pending",updated_at:new Date().toISOString()}).eq("user_id",row.user_id).select("user_id,status").maybeSingle();if(error)throw error;if(!updated)throw new Error("승인 상태를 변경하지 못했습니다.");await admin()}catch(e){alert("승인 취소 실패: "+(e.message||String(e)));revoke.disabled=false}};
            item.append(revoke);approvedBox.append(item);
          });
        }
      };
      async function loadFeedback(){
        const box=p.querySelector("#adminFeedbackList");box.textContent="메시지를 불러오는 중...";
        const {data:messages,error:feedbackError}=await client.from("cbt_feedback").select("id,user_id,email,category,subject,message,status,created_at").neq("status","처리 완료").order("created_at",{ascending:false}).limit(200);
        if(feedbackError){box.textContent="메시지를 불러오지 못했습니다: "+feedbackError.message;return}
        box.replaceChildren();
        if(!messages?.length){box.textContent="접수된 메시지가 없습니다.";return}
        messages.forEach(row=>{
          const item=document.createElement("div");item.className="reviewitem";
          const title=document.createElement("b");title.textContent="["+row.category+"] "+(row.subject||"제목 없음");item.append(title);
          const sender=document.createElement("p");sender.className="muted";sender.textContent=(row.email||"이메일 없음")+" · "+new Date(row.created_at).toLocaleString("ko-KR");item.append(sender);
          const body=document.createElement("p");body.style.whiteSpace="pre-wrap";body.textContent=row.message;item.append(body);
          const controls=document.createElement("div");controls.className="row";
          const status=document.createElement("select");
          ["접수","확인 중","처리 완료"].forEach(value=>{const option=document.createElement("option");option.value=value;option.textContent=value;status.append(option)});
          status.value=row.status;
          const save=document.createElement("button");save.type="button";save.textContent="상태 저장";
          save.onclick=async()=>{
            const targetStatus=status.value;
            save.disabled=true;save.textContent="저장 중...";
            try{
              const {data:updated,error}=await client.from("cbt_feedback").update({status:targetStatus}).eq("id",row.id).select("id,status").maybeSingle();
              if(error)throw error;
              if(!updated)throw new Error("저장된 메시지를 찾지 못했습니다. 관리자 권한을 확인하세요.");
              if(updated.status!==targetStatus)throw new Error("상태 저장 결과가 일치하지 않습니다.");
              if(targetStatus==="처리 완료"){
                item.remove();
                await loadFeedback();
              }else{
                save.textContent="저장 완료";
                status.value=updated.status;
              }
            }catch(e){
              alert("메시지 상태 저장 실패: "+(e.message||String(e)));
              save.textContent="상태 저장";
              await loadFeedback();
            }finally{save.disabled=false}
          };
          const del=document.createElement("button");del.type="button";del.className="secondary";del.textContent="메시지 삭제";
          del.onclick=async()=>{
            if(!confirm("이 메시지를 영구 삭제할까요?"))return;
            del.disabled=true;
            try{
              const {data:removed,error}=await client.from("cbt_feedback").delete().eq("id",row.id).select("id").single();
              if(error)throw error;if(!removed)throw new Error("삭제된 메시지를 확인하지 못했습니다.");
              item.remove();if(!box.children.length)box.textContent="접수된 메시지가 없습니다.";
            }catch(e){alert("메시지 삭제 실패: "+(e.message||String(e)));del.disabled=false}
          };
          controls.append(status,save,del);item.append(controls);box.append(item);
        });
      }
      const feedbackRefresh=p.querySelector("#refreshFeedback");if(feedbackRefresh)feedbackRefresh.onclick=loadFeedback;
      await loadFeedback();
    }
    $("#signIn").onclick=async()=>{const {data,error}=await client.auth.signInWithPassword({email:$("#authEmail").value.trim(),password:$("#authPassword").value});if(error){note("로그인 실패: "+error.message);return}await enter(data.user)};
    $("#signUp").onclick=async()=>{const email=$("#authEmail").value.trim(),password=$("#authPassword").value,name=$("#authName").value.trim();if(!email||password.length<8||!name){note("이메일, 이름, 8자 이상의 비밀번호를 입력하세요.");return}const {error}=await client.auth.signUp({email,password,options:{data:{display_name:name}}});note(error?"신청 실패: "+error.message:"가입 신청이 접수되었습니다. 이메일 인증이 필요한 경우 인증 후 관리자 승인을 기다려 주세요.")};
    $("#signOut").onclick=async()=>{await client.auth.signOut();location.reload()};
    const {data:{session}}=await client.auth.getSession();if(session?.user)await enter(session.user);
    client.auth.onAuthStateChange(async(event,session)=>{if(event==="SIGNED_IN"&&session?.user)await enter(session.user)});
  }).catch(()=>note("인증 모듈을 불러오지 못했습니다. 인터넷 연결을 확인하세요."));
})();
# 전자기기하드웨어개발 L3 CBT

한국어 학습용 웹 CBT 프로젝트입니다.

## 구성

- `index.html`: CBT 화면, 시험·장별 학습·면접 연습
- `questions.js`: 문제은행 데이터
- `config.js`: Supabase 프로젝트 URL과 공개 publishable key
- `auth.js`: 회원가입·로그인·승인 대기·관리자 승인 관리
- `supabase/schema.sql`: 인증 프로필 및 RLS 정책 SQL

## Supabase 연결 상태

- 프로젝트 연결: 완료
- `public.cbt_profiles` 테이블 및 Auth 사용자 생성 트리거: 적용 완료
- RLS 활성화 및 사용자 본인/관리자 조회 정책: 적용 완료
- 관리자 승인·차단 상태 변경 정책: 적용 완료
- 브라우저 설정 파일에 프로젝트 URL 및 공개 publishable key 반영: 완료
- 보안 점검: 현재 경고 없음

브라우저에 들어가는 publishable key는 공개용 키이며, service-role 키는 절대 프론트엔드에 넣지 않습니다.

## 최초 관리자 설정

1. 웹사이트에서 본인 계정으로 회원가입합니다.
2. Supabase Dashboard → SQL Editor에서 아래 SQL을 실행합니다. 이메일은 실제 가입한 본인 이메일로 바꿉니다.

```sql
update public.cbt_profiles
set role = 'admin',
    status = 'approved',
    updated_at = now()
where email = '본인_가입_이메일';
```

3. CBT 사이트에서 로그아웃 후 다시 로그인하면 관리자 메뉴가 표시됩니다.
4. 이후 관리자 메뉴에서 다른 회원의 승인·거절·차단을 처리할 수 있습니다.

최초 관리자 승격은 임의의 이메일을 추측해 자동 실행하지 않도록 남겨 두었습니다.

## GitHub Pages 배포

1. GitHub 저장소의 **Settings → Pages**로 이동합니다.
2. **Build and deployment**에서 **Deploy from a branch**를 선택합니다.
3. Branch는 `main`, 폴더는 `/(root)`로 선택하고 저장합니다.
4. 배포가 완료되면 Settings → Pages에 표시되는 주소로 접속합니다.

현재 GitHub Pages 배포 여부는 아직 확인되지 않았습니다.

## 문제은행 현황 및 검수 주의

현재 저장소 README 기준 문제은행은 총 92개 레코드(지필형 62개, 면접형 30개)로 기재되어 있습니다. 장별 수량은 1장 11개, 2장 13개, 3장 22개, 4장 16개, 5장 15개, 6장 15개입니다.

이 수량은 원본 PDF의 모든 문제를 전수 대조·검수했다는 뜻이 아닙니다. 그림이 포함된 문항, 연결형·완성형·복수정답 문항은 원본 페이지와 정답을 추가로 대조해야 합니다. 자동 채점은 등록된 정답 데이터에 한정되며, 단답형의 표현 차이·동의어를 모두 판정하지 못할 수 있습니다.

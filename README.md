# PeaceInside (피스인사이드)

HTML, CSS, JavaScript로 만든 친구 커뮤니티 사이트입니다.

## 실행 방법

`index.html`을 브라우저에서 더블클릭하면 바로 실행됩니다.

## GitHub 업로드

1. **Git** 설치: https://git-scm.com/download/win
2. **`github-push.bat`** 더블클릭
3. 커밋 메시지 → **Access Token** 입력 (화면에 표시되지 않음)

토큰 파일 방식: `.github-token.example`을 `.github-token`으로 복사 후 토큰 한 줄 저장.

**주의:** 토큰은 채팅·커밋에 올리지 마세요.

저장소: https://github.com/kang314-cmd/PeaceInside.git

## 온라인 호스팅 (GitHub Pages)

푸시가 완료되면 아래 주소에서 사이트에 접속할 수 있습니다.

**https://kang314-cmd.github.io/PeaceInside/**

처음 푸시 후 1~3분 정도 걸릴 수 있습니다. GitHub 저장소 → **Settings → Pages**에서 Source가 **GitHub Actions**로 설정되어 있는지 확인하세요.

> 데이터는 브라우저 localStorage에 저장됩니다. 접속 기기·브라우저마다 별도로 유지됩니다.

## 주요 기능

- 회원가입 / 로그인
- 게시글 · 댓글 · 좋아요
- **운영진 등급 시스템** (5단계)
- **댓글 수정·삭제·차단(숨김)**
- **운영진 조치** (삭제, 사용자 차단, 경고)
- **수습 관리자 결재** (관리자 이상 승인 필요)
- **우편함** (쪽지, 공지, 결재 알림)
- **공지 작성** (관리자 이상 → 전 회원 우편함 발송)

## 운영진 계정

| 등급 | ID | 비밀번호 |
|------|-----|---------|
| 총괄 매니저 | Manager_Omega | Manager_Protocol_Omega |
| 매니저 | Manager_Alpha | Manager_Protocol_Alpha |
| 총괄 관리자 | Manager_Beta | Manager_Protocol_Beta |
| 관리자 | Manager_Gamma | Manager_Protocol_Gamma |
| 수습 관리자 | Manager_Sigma | Manager_Protocol_Sigma |

### 동시 접속 계정 (_n 접미사)

동시 접속 오류 방지를 위해 ID·비밀번호 뒤에 `_0`, `_1` 등을 붙여 별도 계정으로 로그인할 수 있습니다.

```
Manager_Omega_0 / Manager_Protocol_Omega_0
Manager_Omega_1 / Manager_Protocol_Omega_1
```

## 운영진 권한

| 등급 | 본인 댓글 수정·삭제 | 타인 댓글 삭제/차단/경고 |
|------|---------------------|--------------------------|
| 일반 회원 | ✅ | ❌ (댓글 숨김만 가능) |
| 수습 관리자 | ✅ | 결재 요청 → 관리자 이상 승인 필요 |
| 관리자 이상 | ✅ | ✅ 즉시 실행 |

## 파일 구조

```
index.html
css/style.css
js/db.js      — 데이터 & 권한 로직
js/utils.js   — 유틸
js/app.js     — UI
```

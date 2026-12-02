# PICKLY 운영 배포

대상은 Vercel 팀 `tayumanu`의 `inplink` 프로젝트입니다. GitHub의 `yeji020010-source/inplink`에서 CI와 승인된 PR을 거쳐 `main`에 병합하면 프로덕션 배포가 시작됩니다.

## 운영 설정

- 도쿄 리전 PostgreSQL에서 마이그레이션 계정과 웹 런타임 계정을 분리합니다. 마이그레이션 계정에는 스키마와 DB 역할을 만들 수 있는 권한이 필요합니다.
- 마이그레이션 연결을 로컬 프로세스의 `DATABASE_URL`에 주입해 `pnpm db:migrate`를 실행합니다. 같은 연결에 `INITIAL_ADMIN_EMAIL`을 주입하고 `pnpm bootstrap:admin`을 한 번 실행합니다.
- PostgreSQL에서 `NOINHERIT NOBYPASSRLS` 웹 로그인 역할에 `pickly_brand`, `pickly_influencer`, `pickly_admin`, `pickly_auth`, `pickly_jobs`의 역할 전환 권한을 부여합니다. Vercel의 `DATABASE_URL`에는 이 런타임 역할의 연결을 등록합니다.
- Vercel Production에서 `.env.example`의 운영 변수에 실제 설정값을 등록합니다. `NEXT_PUBLIC_APP_URL`은 `https://inplink.vercel.app`입니다. `NEXT_PUBLIC_SHEETS_ENDPOINT`는 기존 랜딩의 선택 설정입니다. `AUTH_SECRET`, `PII_ENCRYPTION_KEY`, `CRON_SECRET`은 운영 전용 값으로 보관합니다.
- CI 통과와 PR 승인 후 병합합니다. 배포 직후 `/api/health`의 200 응답과 `/ko`, `/ja`, 두 로그인 페이지를 확인합니다. 운영자 계정 인증, 테스트 조직 간 접근 제한, 운영자 배송지 권한, Sentry 이벤트 및 Cron 실행을 확인합니다. 실패 시 Vercel에서 이전 Ready 배포로 되돌리고 원인을 수정합니다.

일일 집계는 09:00 KST에 전일 스냅샷을 테넌트별로 합산합니다. 집계 저장소는 운영 전용 스키마에 있으며, 브랜드 대시보드는 기존 최신 지표 조회를 사용합니다.

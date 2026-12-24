import { GENRANK_API_KEY_URL, GENRANK_DOCS_URL } from '@/lib/urls';

/**
 * Shown whenever the server has no GENRANK_API_KEY.
 * No ranking number is rendered here — the app never invents data.
 */
export function ApiKeyMissing({ compact = false, context }: { compact?: boolean; context?: string }) {
  return (
    <section className="status-panel" aria-labelledby="api-key-missing-title" data-error-code="API_KEY_MISSING">
      <span className="status-code is-missing">API_KEY_MISSING</span>
      <h2 id="api-key-missing-title">GenRank API 키가 서버에 설정되지 않았습니다</h2>
      <p className="status-body">
        {context ? `${context} ` : ''}
        이 상태에서는 순위·점수·브랜드 정보를 표시하지 않습니다. 임의의 숫자를 대신 보여 주지 않고, 키를 설정한
        뒤 실제 GenRank.com 데이터로 화면을 채웁니다.
      </p>

      {compact ? null : (
        <ol className="setup-steps">
          <li>
            <a href={GENRANK_API_KEY_URL} target="_blank" rel="noopener noreferrer">
              genrank.com/api-key
            </a>
            에서 Google 계정으로 로그인해 무료 키를 발급받습니다.
            <span className="step-note">
              키는 <code>grk_</code>로 시작하며 한 번만 표시됩니다. 한국어 페이지는 휴대폰 번호 인증을 한 번
              거칩니다.
            </span>
          </li>
          <li>
            프로젝트 루트의 <code>.env.local</code> 파일에 <code>GENRANK_API_KEY=grk_...</code> 를 넣습니다.
            <span className="step-note">
              배포 환경(Vercel 등)에서는 Project Settings → Environment Variables에 같은 이름으로 추가합니다.
              변수 이름을 <code>NEXT_PUBLIC_</code>으로 시작하면 안 됩니다 — 키는 서버에서만 쓰입니다.
            </span>
          </li>
          <li>
            서버를 다시 시작합니다 (<code>npm run dev</code> 또는 재배포).
            <span className="step-note">
              <code>.env.local</code>은 <code>.gitignore</code>에 포함되어 있어 저장소에 커밋되지 않습니다.
            </span>
          </li>
        </ol>
      )}

      <div className="status-actions">
        <a className="btn btn-primary" href={GENRANK_API_KEY_URL} target="_blank" rel="noopener noreferrer">
          API 키 발급 페이지 열기
        </a>
        <a className="btn" href={GENRANK_DOCS_URL} target="_blank" rel="noopener noreferrer">
          GenRank API v2 문서
        </a>
      </div>
    </section>
  );
}

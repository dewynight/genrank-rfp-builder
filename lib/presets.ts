/**
 * Buyer-side templates and navigation shortcuts.
 *
 * These are requirement templates and category entry points only — no ranking numbers
 * or scores live here. Every order, score and week shown in the app comes from the
 * GenRank.com API at request time.
 */

export interface CuratedCategory {
  key: string;
  name: string;
  group: string;
  blurb: string;
}

/** Category keys verified on genrank.com (Korean index) in December 2026. */
export const CURATED_CATEGORIES: CuratedCategory[] = [
  {
    key: 'software-ecommerce-pos',
    name: 'POS 및 리테일 소프트웨어',
    group: '매장·리테일',
    blurb: '매장 결제, 재고, 회원 관리',
  },
  {
    key: 'software-ecommerce-platforms',
    name: '이커머스 플랫폼',
    group: '커머스',
    blurb: '온라인 스토어 구축과 운영',
  },
  {
    key: 'software-ecommerce-sitebuilders',
    name: '웹사이트 빌더',
    group: '커머스',
    blurb: '노코드 홈페이지 제작',
  },
  {
    key: 'software-productivity-groupware',
    name: '그룹웨어 및 협업툴',
    group: 'B2B·협업',
    blurb: '메신저, 전자결재, 사내 협업',
  },
  {
    key: 'software-productivity-projects',
    name: '프로젝트 관리 도구',
    group: 'B2B·협업',
    blurb: '일정, 태스크, 이슈 관리',
  },
  {
    key: 'software-support',
    name: '고객 지원 및 헬프데스크 소프트웨어',
    group: 'B2B·운영',
    blurb: '고객 문의, 티켓, 헬프데스크',
  },
  {
    key: 'software-marketing',
    name: '마케팅 및 영업 소프트웨어',
    group: 'B2B·운영',
    blurb: 'CRM, 캠페인, 리드 관리',
  },
  {
    key: 'software-hr',
    name: '인사 및 채용 소프트웨어',
    group: 'B2B·운영',
    blurb: '채용, 근태, 인사 관리',
  },
  {
    key: 'software-finance',
    name: '재무 및 회계 소프트웨어',
    group: 'B2B·운영',
    blurb: '회계, 세무, 비용 관리',
  },
  {
    key: 'software-security',
    name: '보안 및 개인정보',
    group: 'IT·보안',
    blurb: '계정 보안, 단말, 개인정보',
  },
  {
    key: 'software-data',
    name: '데이터 및 분석 소프트웨어',
    group: 'IT·보안',
    blurb: 'BI, 분석, 데이터 파이프라인',
  },
  {
    key: 'software-ai',
    name: 'AI 및 자동화',
    group: 'IT·보안',
    blurb: 'AI 도구, 워크플로 자동화',
  },
];

export function findCuratedCategory(key: string): CuratedCategory | undefined {
  return CURATED_CATEGORIES.find((c) => c.key === key);
}

export interface RequirementSeed {
  id: string;
  label: string;
}

const CATEGORY_FEATURES: Record<string, RequirementSeed[]> = {
  'software-ecommerce-pos': [
    { id: 'pos-pg', label: '국내 카드·간편결제 연동' },
    { id: 'pos-inventory', label: '재고 관리(입출고·옵션)' },
    { id: 'pos-membership', label: '회원·포인트·쿠폰 관리' },
    { id: 'pos-delivery', label: '배달앱(배민·요기요 등) 연동' },
    { id: 'pos-table', label: '테이블 오더·주방(KDS) 연동' },
    { id: 'pos-multi', label: '본사·다점포 통합 관리' },
    { id: 'pos-offline', label: '네트워크 단절 시 오프라인 결제' },
    { id: 'pos-kiosk', label: '키오스크 연동' },
    { id: 'pos-tax', label: '세금계산서·현금영수증 발행' },
  ],
  'software-ecommerce-platforms': [
    { id: 'ec-orders', label: '상품·재고·주문 통합 관리' },
    { id: 'ec-pg', label: '국내 PG·간편결제 연동' },
    { id: 'ec-shipping', label: '배송·택배사 연동' },
    { id: 'ec-channel', label: '오픈마켓·SNS 채널 연동' },
    { id: 'ec-promo', label: '프로모션·쿠폰·적립금' },
    { id: 'ec-report', label: '매출·정산 리포트' },
    { id: 'ec-login', label: '네이버·카카오 간편 로그인' },
    { id: 'ec-app', label: '자사몰 모바일 앱 제공' },
    { id: 'ec-seo', label: '검색 노출(SEO) 및 메타태그 설정' },
  ],
  'software-ecommerce-sitebuilders': [
    { id: 'sb-domain', label: '도메인 연결·SSL 자동 발급' },
    { id: 'sb-pay', label: '국내 결제 수단 연동' },
    { id: 'sb-responsive', label: '모바일 반응형 템플릿' },
    { id: 'sb-seo', label: '검색엔진(SEO)·메타태그 설정' },
    { id: 'sb-form', label: '예약·문의·신청 폼' },
    { id: 'sb-i18n', label: '다국어 지원' },
    { id: 'sb-code', label: '커스텀 코드·스크립트 삽입' },
    { id: 'sb-backup', label: '백업·버전 관리' },
  ],
  'software-productivity-groupware': [
    { id: 'gw-messenger', label: '사내 메신저(1:1·그룹·채널)' },
    { id: 'gw-approval', label: '전자결재·문서 기안' },
    { id: 'gw-calendar', label: '일정·근태 관리' },
    { id: 'gw-video', label: '화상회의·화면 공유' },
    { id: 'gw-wiki', label: '사내 위키·문서 협업' },
    { id: 'gw-guest', label: '외부 협업(게스트 초대)' },
    { id: 'gw-onprem', label: '온프레미스·프라이빗 배포' },
    { id: 'gw-sso', label: 'SSO·사내 계정(AD) 연동' },
    { id: 'gw-audit', label: '감사 로그·보존 정책' },
  ],
  'software-productivity-projects': [
    { id: 'pj-kanban', label: '칸반·간트·리스트 보기' },
    { id: 'pj-issue', label: '이슈 트래킹·담당자 배정' },
    { id: 'pj-time', label: '타임시트·공수 관리' },
    { id: 'pj-automation', label: '반복 작업 자동화 규칙' },
    { id: 'pj-integration', label: 'GitHub·Slack 등 외부 연동' },
    { id: 'pj-guest', label: '고객·외부 사용자 초대' },
    { id: 'pj-custom', label: '커스텀 필드·워크플로' },
    { id: 'pj-report', label: '리포트·대시보드' },
  ],
  'software-support': [
    { id: 'sp-inbox', label: '이메일·채팅 통합 인박스' },
    { id: 'sp-routing', label: '티켓 자동 분류·담당자 배정' },
    { id: 'sp-sla', label: 'SLA 정책·응답 시간 관리' },
    { id: 'sp-bot', label: '챗봇·셀프서비스' },
    { id: 'sp-kr', label: '국내 채널(카카오톡·네이버톡톡) 연동' },
    { id: 'sp-kb', label: '지식베이스(FAQ) 관리' },
    { id: 'sp-csat', label: '만족도 조사(CSAT)' },
    { id: 'sp-crm', label: 'CRM·주문 데이터 연동' },
  ],
  'software-marketing': [
    { id: 'mk-crm', label: 'CRM·리드·고객 세그먼트' },
    { id: 'mk-campaign', label: '이메일·문자 캠페인 발송' },
    { id: 'mk-track', label: '유입·결제·매출 추적' },
    { id: 'mk-ads', label: '광고 플랫폼(메타·네이버·구글) 연동' },
    { id: 'mk-automation', label: '자동화 시나리오·트리거' },
    { id: 'mk-landing', label: '랜딩페이지 빌더' },
    { id: 'mk-report', label: '리포트·대시보드' },
    { id: 'mk-consent', label: '수신 동의·개인정보 관리' },
  ],
  'software-hr': [
    { id: 'hr-ats', label: '채용 공고·지원자 관리(ATS)' },
    { id: 'hr-attendance', label: '근태·연차 관리' },
    { id: 'hr-payroll', label: '급여 계산·명세서 발급' },
    { id: 'hr-onboarding', label: '전자계약·온보딩' },
    { id: 'hr-review', label: '성과·평가 관리' },
    { id: 'hr-kr', label: '국내 노무·4대보험 규정 대응' },
    { id: 'hr-self', label: '구성원 셀프서비스' },
    { id: 'hr-record', label: '조직도·인사기록 관리' },
  ],
  'software-finance': [
    { id: 'fn-ledger', label: '전표·분개 자동화' },
    { id: 'fn-tax', label: '세금계산서 발행·수집' },
    { id: 'fn-bank', label: '은행 계좌 연동·자동 대사' },
    { id: 'fn-vat', label: '부가세 신고 자료 생성' },
    { id: 'fn-card', label: '법인카드·비용 정산' },
    { id: 'fn-approval', label: '예산·결재 연동' },
    { id: 'fn-kr', label: '국내 회계·세무 규정 대응' },
    { id: 'fn-audit', label: '감사 대비 데이터 보존·로그' },
  ],
  'software-security': [
    { id: 'sc-sso', label: 'SSO·다중인증(MFA)' },
    { id: 'sc-access', label: '권한·접근 제어' },
    { id: 'sc-endpoint', label: '단말·네트워크 보안' },
    { id: 'sc-encrypt', label: '개인정보 암호화·마스킹' },
    { id: 'sc-log', label: '감사 로그·모니터링' },
    { id: 'sc-incident', label: '침해사고 대응·지원' },
    { id: 'sc-cert', label: '국내 인증(ISMS-P, CC인증 등)' },
    { id: 'sc-report', label: '보안 점검 리포트' },
  ],
  'software-data': [
    { id: 'dt-connector', label: '데이터 소스 커넥터(DB·SaaS)' },
    { id: 'dt-dashboard', label: '대시보드·시각화' },
    { id: 'dt-query', label: 'SQL·노코드 분석' },
    { id: 'dt-etl', label: '스케줄링·ETL' },
    { id: 'dt-rls', label: '행 수준 권한·데이터 보안' },
    { id: 'dt-export', label: '데이터 내보내기' },
    { id: 'dt-alert', label: '알림·리포트 공유' },
    { id: 'dt-advanced', label: '예측·고급 분석' },
  ],
  'software-ai': [
    { id: 'ai-api', label: 'LLM API·모델 선택' },
    { id: 'ai-flow', label: '노코드 워크플로 자동화' },
    { id: 'ai-rag', label: '사내 데이터 연동(RAG)' },
    { id: 'ai-cost', label: '사용량·비용 관리' },
    { id: 'ai-privacy', label: '데이터 학습 미사용 보장' },
    { id: 'ai-log', label: '감사·실행 로그' },
    { id: 'ai-ko', label: '한국어 처리 성능' },
    { id: 'ai-private', label: '온프레미스·프라이빗 배포' },
  ],
};

export const GENERIC_REQUIREMENTS: RequirementSeed[] = [
  { id: 'gen-sso', label: '계정·SSO 연동' },
  { id: 'gen-role', label: '역할별 권한 관리' },
  { id: 'gen-export', label: '데이터 백업·내보내기' },
  { id: 'gen-api', label: '오픈 API·연동' },
  { id: 'gen-kr', label: '한국어·국내 고객지원' },
  { id: 'gen-mobile', label: '모바일 지원' },
];

export function getRequirementSeeds(categoryKey: string): RequirementSeed[] {
  const specific = CATEGORY_FEATURES[categoryKey];
  if (!specific) return GENERIC_REQUIREMENTS;
  // Two common items close every template so the checklist stays comparable.
  return [...specific, GENERIC_REQUIREMENTS[2], GENERIC_REQUIREMENTS[4]];
}

export type DimensionId = 'exposure' | 'budget' | 'fit' | 'ease' | 'support';

export interface DimensionDef {
  id: DimensionId;
  label: string;
  shortLabel: string;
  hint: string;
  source: 'genrank' | 'input';
  defaultWeight: number;
}

export const DIMENSIONS: DimensionDef[] = [
  {
    id: 'exposure',
    label: 'AI 노출 신뢰도',
    shortLabel: 'AI 노출',
    hint: 'GenRank.com 점수(이번 주, 이 카테고리)를 후보 중 최고점=100으로 환산',
    source: 'genrank',
    defaultWeight: 30,
  },
  {
    id: 'budget',
    label: '예산 적합도',
    shortLabel: '예산',
    hint: '입력한 연간 견적가와 월 예산 비교 (예산 이내 100, 초과 시 비율만큼 감점)',
    source: 'input',
    defaultWeight: 20,
  },
  {
    id: 'fit',
    label: '필수 기능 충족도',
    shortLabel: '기능',
    hint: '필수 항목 중 "확인됨"의 비율 (확인 필요·불가는 미충족)',
    source: 'input',
    defaultWeight: 30,
  },
  {
    id: 'ease',
    label: '도입·운영 편의',
    shortLabel: '편의',
    hint: '후보별 1~5점 직접 평가 (1점=20 … 5점=100)',
    source: 'input',
    defaultWeight: 10,
  },
  {
    id: 'support',
    label: '지원·안정성',
    shortLabel: '지원',
    hint: '후보별 1~5점 직접 평가 (1점=20 … 5점=100)',
    source: 'input',
    defaultWeight: 10,
  },
];

export const DEFAULT_WEIGHTS: Record<DimensionId, number> = {
  exposure: 30,
  budget: 20,
  fit: 30,
  ease: 10,
  support: 10,
};

export const DEPLOYMENT_OPTIONS = [
  { value: 'cloud', label: '클라우드 SaaS' },
  { value: 'onprem', label: '온프레미스(사내 설치)' },
  { value: 'either', label: '둘 다 검토' },
] as const;

export type DeploymentValue = (typeof DEPLOYMENT_OPTIONS)[number]['value'] | '';

export const SHORTLIST_MIN = 3;
export const SHORTLIST_MAX = 5;
export const SHORTLIST_DEFAULT = 5;

export const COMMON_RFP_REQUESTS: string[] = [
  '제안 가격표: 연간 구독료, 사용자(좌석)당 단가, 초기 구축비, 추가 옵션 요금을 구분해 기재',
  '포함 범위와 제외 범위, 계약 기간 및 갱신 조건',
  '도입 일정: 착수부터 서비스 오픈까지 단계별 일정과 필요 협조 사항',
  'SLA: 가동률 보장, 장애 대응 시간, 지원 시간대와 채널',
  '보안·개인정보: 데이터 보관 위치, 암호화, 접근 통제, 개인정보 처리 위탁 여부',
  '국내 지원 체계: 담당 매니저, 기술 지원, 교육·온보딩 제공 여부',
  '도입 사례: 동일 업종·유사 규모 고객 레퍼런스 1건 이상',
  '계약 종료 시 데이터 이관·삭제 절차',
];

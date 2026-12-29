// 사이트 설정. 오픈 전에 아래 값을 채운다.
window.SITE_CONFIG = {
  // Google Apps Script 웹 앱 배포 URL (apps-script/README.md 참고)
  APPS_SCRIPT_URL: "https://script.google.com/macros/s/AKfycbzaZoySzSAV-je2zTPRga10fT5ji1CnyECpHy0Cpuqqgr6uAhtLUeOLlzbqsVaK2w/exec",
  // 고객 문의 이메일 (Flare Dive)
  CONTACT_EMAIL: "marine-tour@flaredive.com",
  // 예약 마감: 투어일 기준 며칠 전까지 (일본 시간)
  BOOKING_LEAD_DAYS: 3,
  MIN_PEOPLE: 2,
  MAX_PEOPLE: 9, // 상품별 상한은 PRODUCTS.maxPeople
  TIMES: ["08:00", "10:00", "12:00", "14:00"],
  PRODUCTS: {
    snorkel: { price: 6800, minAge: 6, maxAge: 60, maxPeople: 9, name: { ko: "보트 스노클링", en: "Boat Snorkeling" } },
    diving:  { price: 11800, minAge: 12, maxAge: 55, maxPeople: 5, name: { ko: "보트 체험다이빙", en: "Boat Discover Scuba Diving" } }
  }
};

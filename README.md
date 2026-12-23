# 떠날지도

도시와 날짜를 고르면 여행 일정을 만들어 주는 앱입니다. 3D 지구본 표지, 날짜별 일정과 지도, 항공·교통, 숙소, 맛집, 비용, 준비물 화면이 있습니다.

## 바로 쓰기

웹사이트: https://cholmi1.github.io/trip_nolja/

웹사이트에서 AI는 복사해서 묻거나 자기 API 키로 연결합니다.

## 내려받아 쓰기

1. 이 페이지 위쪽의 **Code**, **Download ZIP**을 차례로 누릅니다.
2. 압축을 모두 풀고 `index.html`을 두 번 누릅니다. 설치할 것은 없습니다.

지도, 날씨, 장소 자료를 가져오려면 인터넷 연결이 필요합니다.

## AI로 내용 보강하기

AI 없이도 일정을 만들 수 있습니다. 더 자세한 내용이 필요하면 일정 화면의 「AI 보강」에서 자기 AI를 고릅니다.

| AI | 연결 방법 |
|---|---|
| 모든 AI | 질문을 복사해서 묻고 답을 붙여넣기 |
| ChatGPT, Gemini 구독 | Node.js와 Codex 또는 Antigravity CLI를 설치해 로그인한 뒤 「AI 연결 시작」 실행 (윈도우) |
| DeepSeek, Gemini 키, OpenRouter, Ollama, OpenAI 방식 서비스 | 「다른 AI」에서 자기 API 키와 모델 고르기 |

Claude 구독은 [회사 약관](https://code.claude.com/docs/en/legal-and-compliance)에 따라 복사해서 묻기로만 쓸 수 있습니다.

## 개인정보

- 일정과 API 키는 쓰는 사람의 브라우저에만 저장됩니다.
- AI에는 도시, 날짜, 장소 이름, 직접 적은 부탁만 보냅니다. 예약번호, 메모, 숙소, 비용은 보내지 않습니다.

AI와 지도의 내용은 틀릴 수 있습니다. 영업시간, 휴무, 예약은 가기 전에 공식 사이트에서 확인하세요.

## 고쳐서 다시 만들기

```
cd 제작원본
npm install
npm test
npm run build
```

`제작원본/src`를 고치고 빌드하면 `app` 폴더가 바뀝니다.

## 자료 출처

지도와 장소는 OpenStreetMap, 소개는 위키백과·위키보이지·위키데이터, 지구 그림은 Solar System Scope의 자료입니다. 함께 쓴 프로그램과 이용 허락은 [app/licenses.txt](app/licenses.txt)에 있습니다.

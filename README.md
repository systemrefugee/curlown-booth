# 컬로운 부스 테스터 · 소스

컬로운(Curlown) 졸업 전시 부스에서 쓴 곱슬 진단 테스터의 소스예요. 방문자가 갤럭시 탭에서 네 가지 질문에 답하면 결과를 보여 주고, NIIMBOT B21 Pro로 결과 라벨을 출력해요.

- 사이트: https://systemrefugee.github.io/curlown-booth/booth.html
- 이 브랜치(`source`)는 12/08에 올린 버전의 소스이고, 사이트 파일은 `main` 브랜치에 있어요.

## 실행

```sh
npm install
npm run dev     # http://localhost:8443/booth.html
npm test
```

프린터 연결(USB · 블루투스)은 Chrome의 Web Serial · Web Bluetooth를 써서 https나 localhost에서만 돼요. 워드마크를 3초 동안 누르면 스태프 패널이 열려요.

## 구성

| 경로 | 내용 |
|---|---|
| `booth.html`, `src/booth/` | 부스 테스터 화면과 라벨 출력(`src/booth/print/`, [@mmote/niimbluelib](https://github.com/MultiMote/niimbluelib)) |
| `public/labels/` | 결과 라벨 90장. `npm run labels`가 만들고 디자이너 원본과 비교해요 |
| `ipad.html`, `src/ipad/` | 전시용 iPad 앱. 부스 테스터와 그림·문구를 함께 써요 |
| `index.html`, `src/` 나머지 | 휴대폰 앱 프로토타입 |
| `scripts/` | 라벨·그림 추출, 화면 점검 스크립트 |
| `tests/` | `node --test` 테스트 |

디자이너 원본 파일(`BI정리/` 폴더의 .ai)은 저장소에 없어요. 이미 추출한 결과가 저장소에 들어 있어서 실행과 빌드에는 필요 없어요. `labels:master`, `booth:art`, `ipad:art` 같은 추출 스크립트만 저장소 바깥의 `BI정리/` 폴더를 찾고, `booth:art`와 `ipad:art`는 `CURLOWN_BI`로 그 경로를 줄 수 있어요.

## 배포

`main`은 `npx vite build --base /curlown-booth/`로 만든 결과물이에요. 라벨은 코드에서 `/labels/`로 불러서, 빌드한 번들 안의 이 경로를 `/curlown-booth/labels/`로 바꾼 뒤 올렸어요.

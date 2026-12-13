# 📷 사진으로 영상 만들기

어르신도 쉽게 쓸 수 있도록 글씨와 버튼을 크게 만든 사진 슬라이드 영상 제작 사이트다.

- 사진을 차례대로 넣으면 부드럽게 겹치며 바뀌는 영상이 된다.
- 사진마다 보이는 시간(2~20초)을 정하고, 전체 시간표(타임라인)로 확인할 수 있다.
- 사진마다 자막을 넣을 수 있고, 자막 글씨체(8가지)와 크기를 고를 수 있다.
- 한 화면에 사진을 2~4장까지 함께 배치할 수 있다 (배치는 장 수에 맞춰 자동).
- 잔잔한 노래 8곡, 신나는 노래 7곡 중에서 배경 음악을 고를 수 있다.
- 가로(TV·컴퓨터) / 세로(휴대폰) 화면을 고를 수 있다.
- 모든 작업은 브라우저 안에서만 처리되어 사진이 서버로 올라가지 않는다.

## 음악 출처

모든 배경 음악은 Kevin MacLeod (incompetech.com)의 곡이며
[Creative Commons: By Attribution 4.0](https://creativecommons.org/licenses/by/4.0/) 라이선스로 사용한다.
한국어 제목은 분위기에 맞게 새로 붙인 이름이다.

| 파일 | 한국어 제목 | 원래 제목 |
|---|---|---|
| calm01 | 달빛 아래 피아노 | Gymnopedie No 1 (에릭 사티 작곡) |
| calm02 | 꿈꾸는 오후 | Dreamer |
| calm03 | 따뜻한 마음 | Heartwarming |
| calm04 | 추억의 한 장면 | Touching Moments Four - Melody |
| calm05 | 느긋한 기타 소리 | Laid Back Guitars |
| calm06 | 햇살 가득한 창가 | Bathed in the Light |
| calm07 | 포근한 저녁 | At Rest |
| calm08 | 봄날의 산책 | Easy Lemon |
| fun01 | 즐거운 나들이 | Carefree |
| fun02 | 꽥꽥 오리 행진 | Fluffing a Duck |
| fun03 | 신나는 동물원 | Monkeys Spinning Monkeys |
| fun04 | 행복한 하루 | Life of Riley |
| fun05 | 골목길 잔치 | Happy Alley |
| fun06 | 씩씩한 발걸음 | Jaunty Gumption |
| fun07 | 빙글빙글 회전목마 | Merry Go |

"곡 제목" Kevin MacLeod (incompetech.com)
Licensed under Creative Commons: By Attribution 4.0 License
http://creativecommons.org/licenses/by/4.0/

(용량을 줄이기 위해 원본을 96kbps로 다시 압축했다.)

## 사용한 라이브러리

- [mp4-muxer](https://github.com/Vanilagy/mp4-muxer) (MIT License, Copyright (c) 2023 Vanilagy) — 영상을 정상 mp4 파일로 묶는 데 사용

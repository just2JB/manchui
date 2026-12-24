/**
 * 안무(대형) API. 팀 대형과 개인 대형.
 *
 * 팀 대형 — 보기: 팀원 누구나. 편집: 곡장·부곡장, 그리고 팀 설정이 "팀원 모두"일 때 팀원.
 * 개인 대형 — 보기 · 편집: 주인 (연동한 만취 계정과 대형 앱 계정은 한 사람). 공유 링크 키(?key=)를 아는 로그인 계정은 보기만.
 * 저장은 version 을 맞춰야 한다 (다른 사람이 먼저 저장했으면 409).
 */
const express = require("express");
const requireFormationAuth = require("../../middleware/requireFormationAuth");

const router = express.Router();

// 대형 API 는 모두 로그인한 사람만
router.use(requireFormationAuth);
// 이름이 정해진 주소(/team · /my-teams · /personal · /trash)가 /:id 보다 먼저 와야 한다
router.use(require("./teams"));
router.use(require("./personal"));
router.use(require("./trash"));
router.use(require("./backups"));
router.use(require("./doc"));

module.exports = router;

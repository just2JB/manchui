import React, { useCallback, useEffect, useId, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import "./Mypage.css";
import "./EditProfile.css";
import MypageProfileCard from "./MypageProfileCard";
import { cardTurn } from "./cardTurn";
import FormationAccountRow from "./FormationAccountRow";
import { MdOutlineKeyboardArrowRight } from "react-icons/md";
import apiClient from "../../../api/apiClient";
import { startKakaoLink } from "../../../api/auth";
import { useManchuiModal } from "../../../hooks/ManchuiModal";
import { useAuth } from "../../../context/AuthContext";
import { useQueryClient } from "@tanstack/react-query";
import { deleteAvatar, uploadAvatar } from "../../../api/avatarApi";
import { clubKeys } from "../../../queries/clubQueryKeys";
import AvatarCropper from "../../../components/UserAvatar/AvatarCropper";
import { readTripMessage } from "../../../utils/signInTrip";

const EditProfile = () => {
  const { user, setUser, clearSession, verifySession } = useAuth();
  const manchuiModal = useManchuiModal();
  const nav = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [kakaoLinkLoading, setKakaoLinkLoading] = useState(false);
  const queryClient = useQueryClient();
  // 팀 화면에 저장해 둔 멤버 사진 버전도 새로 받게
  const refreshTeamsAfterAvatarChange = () =>
    queryClient.invalidateQueries({ queryKey: [...clubKeys.all, "team"] });
  const avatarInputId = useId();
  const [avatarBusy, setAvatarBusy] = useState(false);
  const hasAvatar = Boolean(user?.avatarVersion);

  /** 고른 사진 → 위치 조정 창 → 저장 */
  const [cropFile, setCropFile] = useState(null);

  const handleAvatarSelect = (event) => {
    const file = event.target.files?.[0];
    event.target.value = ""; // 같은 사진을 다시 골라도 동작하게
    if (!file || avatarBusy) return;
    setCropFile(file);
  };

  const closeCropper = useCallback(() => setCropFile(null), []);

  const handleCropError = useCallback(
    async (error) => {
      setCropFile(null);
      await manchuiModal(error?.message ?? "사진을 열지 못했어요.");
    },
    [manchuiModal],
  );

  const handleCropConfirm = async (blob) => {
    if (avatarBusy) return;
    setAvatarBusy(true);
    try {
      const avatarVersion = await uploadAvatar(blob);
      setUser((prev) => (prev ? { ...prev, avatarVersion } : prev));
      void refreshTeamsAfterAvatarChange();
      setCropFile(null);
    } catch (error) {
      // 창은 열어 둔 채로 알려서 다시 저장해 볼 수 있게
      await manchuiModal(
        error.response?.data?.message ?? error.message ?? "사진을 올리지 못했어요.",
      );
    } finally {
      setAvatarBusy(false);
    }
  };

  const handleAvatarDelete = async () => {
    if (avatarBusy) return;
    if (!(await manchuiModal("프로필 사진을 지울까요?", "confirm"))) return;
    setAvatarBusy(true);
    try {
      await deleteAvatar();
      setUser((prev) => (prev ? { ...prev, avatarVersion: null } : prev));
      void refreshTeamsAfterAvatarChange();
    } catch (error) {
      await manchuiModal(error.response?.data?.message ?? "사진을 지우지 못했어요.");
    } finally {
      setAvatarBusy(false);
    }
  };

  const isKakaoLinked = Boolean(user?.kakaoId);
  const canLinkKakao =
    user && !user.kakaoId && user.authProvider !== "kakao";

  // 카카오에 다녀온 결과
  const [linkError] = useState(() => {
    const error = searchParams.get("kakaoLinkError");
    return error && readTripMessage(error, "카카오 연동에 실패했습니다. 다시 시도해 주세요.");
  });
  useEffect(() => {
    const linkResult = searchParams.get("kakaoLink");
    if (!linkResult && !searchParams.get("kakaoLinkError")) return;

    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete("kakaoLink");
    nextParams.delete("kakaoLinkError");
    setSearchParams(nextParams, { replace: true });

    const run = async () => {
      if (
        linkResult === "success" ||
        linkResult === "success-email-updated"
      ) {
        await verifySession();
        await manchuiModal(
          linkResult === "success-email-updated"
            ? "카카오 계정이 연동되었습니다. 로그인 이메일이 카카오 이메일로 변경되었습니다."
            : "카카오 계정이 연동되었습니다.",
        );
        return;
      }
      if (linkError) {
        await manchuiModal(linkError);
      }
    };

    void run();
  }, [searchParams, setSearchParams, linkError, verifySession, manchuiModal]);

  const handleKakaoLink = async () => {
    if (kakaoLinkLoading || !canLinkKakao) return;

    const ok = await manchuiModal(
      "등록된 이메일과 카카오 이메일이 다를 경우, 연동 후 로그인 이메일이 카카오 이메일로 변경됩니다. 계속하시겠습니까?",
      "confirm",
    );
    if (!ok) return;

    setKakaoLinkLoading(true);
    try {
      await startKakaoLink("/club/mypage/profile");
    } catch (error) {
      setKakaoLinkLoading(false);
      await manchuiModal(
        error.response?.data?.message ?? "카카오 연동을 시작하지 못했습니다.",
      );
    }
  };

  const deleteUserHandle = async () => {
    const ok = await manchuiModal(
      "계정을 지울까요? 되돌릴 수 없어요.\n· 곡장인 팀은 부곡장(없으면 먼저 들어온 팀원)에게 넘어가요.\n· 앞으로의 동방 예약은 취소돼요.\n· 곡 추천 글은 '탈퇴한 부원' 이름으로 남아요.",
      "confirm",
    );
    if (!ok) return;
    try {
      const response = await apiClient.post(
        `/api/auth/delete/${user._id}`,
        {},
        { withCredentials: true },
      );
      clearSession();
      await manchuiModal(response.data.message);
      nav("/club");
    } catch (error) {
      await manchuiModal(
        error.response?.data?.message ?? "삭제에 실패했습니다.",
      );
    }
  };

  return (
    <div className="mypageHub editProfile">
      <button
        type="button"
        className="mypageSaved__back"
        onClick={() => nav("/club/mypage", cardTurn())}
      >
        ← 마이페이지
      </button>

      <h1 className="mypageHub__pageTitle">내 정보 수정</h1>

      <MypageProfileCard
        user={user}
        isKakaoLinked={isKakaoLinked}
        avatarInputId={avatarInputId}
        avatarBusy={avatarBusy}
      />
      <input
        id={avatarInputId}
        type="file"
        accept="image/*"
        className="editProfile__avatarInput"
        onChange={handleAvatarSelect}
        disabled={avatarBusy}
      />
      {cropFile ? (
        <AvatarCropper
          file={cropFile}
          busy={avatarBusy}
          onCancel={closeCropper}
          onConfirm={(blob) => void handleCropConfirm(blob)}
          onError={handleCropError}
        />
      ) : null}

      <section className="mypageHub__section" aria-label="계정 정보">
        <div className="mypageHub__sectionTitle mypageHub__sectionTitle--ko">
          계정
        </div>
        <ul className="mypageHub__menuList">
          <li className="mypageHub__menuItem">
            <label
              htmlFor={avatarInputId}
              data-spot="my-photo"
              className={`mypageHub__menuRow editProfile__avatarRow${avatarBusy ? " is-busy" : ""}`}
              data-jelly="wide"
            >
              <span className="editProfile__label">프로필 사진</span>
              <span className="editProfile__value editProfile__value--action">
                {avatarBusy ? "올리는 중…" : hasAvatar ? "바꾸기" : "추가하기"}
              </span>
              <MdOutlineKeyboardArrowRight
                className="mypageHub__menuRowArrow"
                aria-hidden
              />
            </label>
          </li>
          {hasAvatar ? (
            <li className="mypageHub__menuItem">
              <button
                type="button"
                className="mypageHub__menuRow"
                onClick={() => void handleAvatarDelete()}
                disabled={avatarBusy}
              >
                <span className="editProfile__label">사진 삭제</span>
                <span className="editProfile__value">기본 이미지로</span>
                <MdOutlineKeyboardArrowRight
                  className="mypageHub__menuRowArrow"
                  aria-hidden
                />
              </button>
            </li>
          ) : null}
          <li className="mypageHub__menuItem">
            <button
              type="button"
              className="mypageHub__menuRow"
              data-spot="my-name"
              onClick={() => nav("/club/mypage/username")}
            >
              <span className="editProfile__label">이름</span>
              <span className="editProfile__value">{user?.username ?? "—"}</span>
              <MdOutlineKeyboardArrowRight
                className="mypageHub__menuRowArrow"
                aria-hidden
              />
            </button>
          </li>
          <li className="mypageHub__menuItem">
            <button
              type="button"
              className="mypageHub__menuRow"
              onClick={() => nav("/club/mypage/Identification")}
            >
              <span className="editProfile__label">아이디</span>
              <span className="editProfile__value">{user?.Identification ?? "—"}</span>
              <MdOutlineKeyboardArrowRight
                className="mypageHub__menuRowArrow"
                aria-hidden
              />
            </button>
          </li>
          <li className="mypageHub__menuItem">
            <button
              type="button"
              className="mypageHub__menuRow"
              data-spot="my-password"
              onClick={() => nav("/club/mypage/password")}
              hidden={user?.authProvider === "kakao"}
            >
              <span className="editProfile__label">비밀번호</span>
              <span className="editProfile__value"><span aria-label="설정됨">••••••••</span></span>
              <MdOutlineKeyboardArrowRight
                className="mypageHub__menuRowArrow"
                aria-hidden
              />
            </button>
          </li>
          <li className="mypageHub__menuItem">
            {isKakaoLinked ? (
              <div className="mypageHub__menuRow editProfile__rowStatic" data-spot="my-kakao">
                <span className="editProfile__label">카카오</span>
                <span className="editProfile__value">연동됨</span>
              </div>
            ) : canLinkKakao ? (
              <button
                type="button"
                className="mypageHub__menuRow"
                data-spot="my-kakao"
                onClick={() => void handleKakaoLink()}
                disabled={kakaoLinkLoading}
              >
                <span className="editProfile__label">카카오</span>
                <span className="editProfile__value editProfile__value--action">
                  {kakaoLinkLoading ? "연동 중…" : "연동하기"}
                </span>
                <MdOutlineKeyboardArrowRight
                  className="mypageHub__menuRowArrow"
                  aria-hidden
                />
              </button>
            ) : null}
          </li>
          <FormationAccountRow />
        </ul>
      </section>

      <section className="mypageHub__section" aria-label="계정 관리">
        <div className="mypageHub__sectionTitle mypageHub__sectionTitle--ko">
          계정 관리
        </div>
        <ul className="mypageHub__menuList">
          <li className="mypageHub__menuItem">
            <button
              type="button"
              className="mypageHub__menuRow mypageHub__menuRow--danger editProfile__deleteRow"
              data-spot="my-leave"
              onClick={() => void deleteUserHandle()}
            >
              <span className="editProfile__deleteText">
                <span>계정 삭제</span>
                <small>삭제하면 되돌릴 수 없어요</small>
              </span>
              <MdOutlineKeyboardArrowRight
                className="mypageHub__menuRowArrow"
                aria-hidden
              />
            </button>
          </li>
        </ul>
      </section>
    </div>
  );
};

export default EditProfile;

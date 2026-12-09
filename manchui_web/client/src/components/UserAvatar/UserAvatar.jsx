import React, { useState } from "react";
import { IoPersonOutline } from "react-icons/io5";
import { avatarSrc } from "../../api/avatarApi";
import "./UserAvatar.css";

/**
 * 프로필 사진 동그라미. 사진이 없거나 못 불러오면 fallback 모양:
 *   "initial" 이름 첫 글자 (여러 사람을 구분해야 하는 목록)
 *   "icon"    사람 아이콘 (명함·내 정보처럼 이름이 옆에 이미 있는 곳)
 * size 는 CSS 크기(px). 꾸밈은 className 으로.
 */
export default function UserAvatar({ user, size = 40, className = "", alt, fallback = "initial" }) {
  const src = avatarSrc(user);
  const [failedSrc, setFailedSrc] = useState(null);
  const initial = String(user?.username ?? "").trim().charAt(0) || "?";
  const showImage = src && failedSrc !== src;

  return (
    <span
      className={`userAvatar${className ? ` ${className}` : ""}`}
      style={{ "--avatar-size": `${size}px` }}
    >
      {showImage ? (
        <img
          className="userAvatar__img"
          src={src}
          alt={alt ?? ""}
          width={size}
          height={size}
          loading="lazy"
          decoding="async"
          draggable={false}
          onError={() => setFailedSrc(src)}
        />
      ) : fallback === "icon" ? (
        <IoPersonOutline className="userAvatar__icon" aria-hidden />
      ) : (
        <span className="userAvatar__initial" aria-hidden>
          {initial}
        </span>
      )}
    </span>
  );
}

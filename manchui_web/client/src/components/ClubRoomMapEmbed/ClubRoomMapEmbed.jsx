import React, { useEffect, useRef, useState } from "react";
import { IoLinkOutline } from "react-icons/io5";
import {
  CLUB_ROOM_ADDRESS,
  CLUB_ROOM_COORDS,
  CLUB_ROOM_KAKAO_WCONG,
  CLUB_ROOM_PLACE_NAME,
  getKakaoMapLinkUrl,
  getNaverMapLinkUrl,
} from "../../constants/clubRoomLocation";
import { loadKakaoMaps } from "../../utils/kakaoMapsLoader";
import kakaoMapBasic from "../../assets/kakao/kakaomap_basic.png";
import naverMapIcon from "../../assets/naver/navermap_icon.png";
import "./ClubRoomMapEmbed.css";

async function copyAddress(text) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }

  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.left = "-9999px";
  document.body.appendChild(textarea);
  textarea.select();
  const ok = document.execCommand("copy");
  document.body.removeChild(textarea);
  if (!ok) throw new Error("copy failed");
}

const ClubRoomMapEmbed = ({ height = 360, className = "" }) => {
  const containerRef = useRef(null);
  const [mapState, setMapState] = useState("loading"); // loading | ready | error
  const rootClass = ["clubRoomMapEmbed", className].filter(Boolean).join(" ");

  const handleCopyAddress = async () => {
    try {
      await copyAddress(CLUB_ROOM_ADDRESS);
    } catch {
      window.prompt("아래 주소를 복사해 주세요:", CLUB_ROOM_ADDRESS);
    }
  };

  useEffect(() => {
    let cancelled = false;
    let resizeObserver;

    loadKakaoMaps()
      .then((maps) => {
        const el = containerRef.current;
        if (cancelled || !el) return;
        let position = new maps.LatLng(CLUB_ROOM_COORDS.lat, CLUB_ROOM_COORDS.lng);
        const map = new maps.Map(el, { center: position, level: 3 });
        const marker = new maps.Marker({ position, title: CLUB_ROOM_PLACE_NAME });
        marker.setMap(map);
        map.addControl(new maps.ZoomControl(), maps.ControlPosition.RIGHT);

        // 카카오맵 장소 좌표(WCONGNAMUL)를 SDK 로 정확히 변환해 마커를 옮긴다.
        if (maps.services?.Geocoder) {
          new maps.services.Geocoder().transCoord(
            CLUB_ROOM_KAKAO_WCONG.x,
            CLUB_ROOM_KAKAO_WCONG.y,
            (result, status) => {
              if (cancelled || status !== maps.services.Status.OK || !result?.[0]) return;
              position = new maps.LatLng(Number(result[0].y), Number(result[0].x));
              marker.setPosition(position);
              map.setCenter(position);
            },
            {
              input_coord: maps.services.Coords.WCONGNAMUL,
              output_coord: maps.services.Coords.WGS84,
            },
          );
        }

        // 모달 안에서 열리면 처음 크기가 0일 수 있어, 크기가 바뀔 때마다 다시 맞춘다.
        if (typeof ResizeObserver !== "undefined") {
          resizeObserver = new ResizeObserver(() => {
            map.relayout();
            map.setCenter(position);
          });
          resizeObserver.observe(el);
        }
        setMapState("ready");
      })
      .catch(() => {
        if (!cancelled) setMapState("error");
      });

    return () => {
      cancelled = true;
      resizeObserver?.disconnect();
    };
  }, []);

  return (
    <div className={rootClass}>
      <div className="clubRoomMapEmbed__addressRow">
        <p className="clubRoomMapEmbed__addressText">{CLUB_ROOM_ADDRESS}</p>
        <button
          type="button"
          className="clubRoomMapEmbed__addressCopyBtn"
          onClick={() => void handleCopyAddress()}
          aria-label="주소 복사"
        >
          <IoLinkOutline className="clubRoomMapEmbed__addressCopyIcon" aria-hidden />
        </button>
      </div>
      <div
        className="clubRoomMapEmbed__frameWrap"
        style={{ height, minHeight: height }}
      >
        <div
          ref={containerRef}
          className="clubRoomMapEmbed__kakao"
          role="img"
          aria-label={`${CLUB_ROOM_PLACE_NAME} 위치 지도`}
        />
        {mapState === "error" && (
          <p className="clubRoomMapEmbed__fallback">
            지도를 불러오지 못했어요. 아래 링크로 위치를 확인해 주세요.
          </p>
        )}
      </div>
      <div className="clubRoomMapEmbed__links">
        <a
          className="clubRoomMapEmbed__link"
          href={getKakaoMapLinkUrl()}
          target="_blank"
          rel="noopener noreferrer"
        >
          <img
            src={kakaoMapBasic}
            alt=""
            className="clubRoomMapEmbed__linkIcon"
            width={18}
            height={18}
          />
          카카오맵에서 보기
        </a>
        <a
          className="clubRoomMapEmbed__link"
          href={getNaverMapLinkUrl()}
          target="_blank"
          rel="noopener noreferrer"
        >
          <img
            src={naverMapIcon}
            alt=""
            className="clubRoomMapEmbed__linkIcon"
            width={18}
            height={18}
          />
          네이버지도에서 보기
        </a>
      </div>
    </div>
  );
};

export default ClubRoomMapEmbed;

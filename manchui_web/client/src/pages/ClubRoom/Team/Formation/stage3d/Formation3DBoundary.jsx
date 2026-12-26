import React from "react";
import { t } from "../model/i18n";

/**
 * 3D 보기 코드를 못 받았거나(배포 뒤 옛 파일이 없어짐) 그리다 오류가 나도
 * 편집기 전체가 오류 화면으로 바뀌지 않게, 3D 자리만 안내로 바꾼다.
 */
class Formation3DBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    console.error("3D view failed:", error);
  }

  render() {
    if (this.state.failed) {
      return (
        <div className="fm3d fm3d--failed" role="alert">
          <p>{t("3D 보기를 불러오지 못했어요. 새로 고친 뒤 다시 열어 주세요.")}</p>
        </div>
      );
    }
    return (
      <React.Suspense fallback={<div className="fm3d" />}>{this.props.children}</React.Suspense>
    );
  }
}

export default Formation3DBoundary;

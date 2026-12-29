import React from "react";
import { lazyPart } from "../../../layouts/lazyPage";
import HelperHost from "./HelperHost";
import { HELPER } from "./helperSettings";

const load = () => import("./FormationHelperLive");
const Live = lazyPart(load);

/** 대형 서비스의 도우미 */
const FormationHelper = () => <HelperHost at="/formation" setting={HELPER.on} load={load} Live={Live} />;

export default FormationHelper;

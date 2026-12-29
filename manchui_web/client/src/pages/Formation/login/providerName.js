import { k, t } from "../../ClubRoom/Team/Formation/model/i18n";

const NAME = { kakao: k("카카오"), google: k("구글"), apple: k("Apple") };
export const providerName = (provider) => t(NAME[provider]);

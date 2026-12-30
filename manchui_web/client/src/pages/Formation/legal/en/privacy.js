import { SERVICE_NAME } from "../../shell/formationBrand.js";
import { CONTACT_EMAIL } from "../formationContact.js";

/** 개인정보 처리방침의 영어 번역. ko/privacy.js 를 고치면 같이 고친다 */
export const privacy = {
  title: "Privacy Policy",
  effectiveDate: "December 25, 2026",
  intro: `What the ${SERVICE_NAME} app and website collect, what it is used for and when it is deleted. This is a translation. If it differs from the Korean version, the Korean version applies.`,
  summary: [
    { title: "Sign in only for the cloud", text: "Without signing in, everything stays on your device." },
    { title: "Videos are never uploaded", text: "Practice videos stay on your device even after you sign in." },
    { title: "No ads or analytics", text: "We collect only what the service needs." },
    { title: "Delete your account anytime", text: "Delete your account and projects in the app or on the web." },
  ],
  sections: [
    {
      id: "notice",
      title: "Changes from January 6, 2027",
      blocks: [
        {
          type: "p",
          text: "The web address changes to https://formplay.page. The company that provides the web pages and passes on requests from the web changes from Vercel Inc. (USA) to Cloudflare, Inc. (USA). The information handled and how long it is kept stay the same.",
        },
      ],
    },
    {
      id: "device",
      title: "Nothing is collected unless you sign in",
      blocks: [
        {
          type: "p",
          text: `You can use the ${SERVICE_NAME} app without signing in. Projects you create and audio and video you add are then stored only on your device and never reach us.`,
        },
        {
          type: "p",
          text: "Videos, and audio you add to the player, are not uploaded even after you sign in. Access to photos and videos is used only to choose videos to watch with your formations or in the player, and to save formation sheets as images. Deleting the app also deletes everything it stored on the device.",
        },
      ],
    },
    {
      id: "items",
      title: "What we collect when you use the cloud, and for how long",
      blocks: [
        {
          type: "table",
          columns: ["Category", "What we collect", "How long we keep it"],
          rows: [
            [
              "Account",
              "The member ID, name or nickname, and email address given to us by the company you sign in with (Kakao, Google or Apple). For Apple, we also store a token used to disconnect the sign-in",
              "Until you delete your account",
            ],
            [
              "Cloud projects",
              "Titles, stages, dancer names and positions, notes, beats, uploaded audio files and previous versions",
              "Until you delete the project. Deleted projects stay in Trash for the 7, 14 or 30 days you choose and are then erased",
            ],
            ["Linked club account (optional)", "The ID of the club account you linked", "Until you unlink it or delete your account"],
            ["Sign-in status", "A sign-in token that identifies your device", "Until you sign out, or up to 30 days without use"],
            [
              "Access records",
              "IP address, time of access, address requested, and type of browser and device",
              "Up to 15 minutes to count sign-in attempts. Records kept by the companies that host our server follow the periods they set",
            ],
          ],
        },
        {
          type: "note",
          text: "You can use nicknames for the dancers in a project. Please enter other people's real names or contact details only when you really need them.",
        },
      ],
    },
    {
      id: "purpose",
      title: "What we use it for",
      blocks: [
        {
          type: "list",
          items: [
            "To recognize you when you sign in and let you continue the same projects on several devices.",
            "To let people view projects together in a team or through a shared link.",
            "To prevent unauthorized access and answer questions.",
          ],
        },
        { type: "p", text: "We do not use it for advertising or visitor analytics, and the service contains no advertising or analytics tools." },
      ],
    },
    {
      id: "seen",
      title: "What other people can see",
      blocks: [
        {
          type: "list",
          items: [
            {
              label: "Shared links",
              text: "People who have the link and sign in can see the project, its notes and its audio. Once you stop sharing, the link no longer works.",
            },
            { label: "Team projects", text: "Members of the team can see the project, its notes and its audio." },
            { label: "My projects", text: "Projects you have not shared are visible only to you. A club account you linked counts as you." },
          ],
        },
      ],
    },
    {
      id: "third",
      title: "Companies that work for us, and transfers abroad",
      blocks: [
        {
          type: "p",
          text: "We do not sell personal data or hand it to others. To run the service, we rely on the companies below for storage and delivery, and data may be stored outside Korea.",
        },
        {
          type: "table",
          columns: ["Company (country)", "What they do", "Data"],
          rows: [
            ["Vercel Inc. (USA)", "Provides the web pages and passes on requests from the web", "Access records, data exchanged on the web"],
            ["Render Services, Inc. (USA)", "Runs the server", "Accounts, projects, access records"],
            ["MongoDB, Inc. (USA)", "Stores the database", "Accounts, projects, sign-in status"],
            ["Cloudflare, Inc. (USA)", "Stores audio files", "Uploaded audio files"],
          ],
        },
        {
          type: "p",
          text: "Data is sent over encrypted connections each time you use the service and is kept only for the periods listed above. If you do not want your data transferred abroad, you can use the app on your device without signing in.",
        },
        {
          type: "p",
          text: "When you sign in, the company you choose (Kakao, Google or Apple) confirms who you are on its own page. We do not send your projects to that company.",
        },
      ],
    },
    {
      id: "delete",
      title: "How to delete your account and data",
      blocks: [
        {
          type: "list",
          items: [
            { label: "App", text: "Settings › Delete account" },
            { label: "Web", text: "My account at the top right › Delete account" },
            {
              label: "If you can't sign in",
              text: `Write to ${CONTACT_EMAIL} and include the email address you signed in with. We will confirm that it is you and delete the account.`,
            },
          ],
        },
        {
          type: "p",
          text: "When you delete your account, we immediately delete your account information and the projects and audio you made with it. They cannot be restored. Team projects stay because the team shares them, and a club account you linked is not affected.",
        },
      ],
    },
    {
      id: "rights",
      title: "Your rights",
      blocks: [
        {
          type: "p",
          text: "You can ask to see, correct or delete your data, or ask us to stop processing it. For requests you cannot make in the app or on the web, write to the email address below and we will handle them without delay.",
        },
        {
          type: "p",
          text: "Children under 14 cannot create an account. If we learn that an account belongs to a child under 14, we delete it right away.",
        },
      ],
    },
    {
      id: "auto",
      title: "What is stored in your browser and on your device",
      blocks: [
        {
          type: "p",
          text: "We store a cookie that keeps you signed in, your account name and email address, and settings such as the theme and playback speed. The app also keeps copies of cloud projects on the device and deletes them when you sign out. If you clear cookies and storage in your browser settings, you will need to sign in again.",
        },
      ],
    },
    {
      id: "safety",
      title: "How we protect your data",
      blocks: [
        {
          type: "list",
          items: [
            "We do not collect passwords. The company you choose confirms your sign-in.",
            "All data is sent over encrypted connections (HTTPS).",
            "Audio files are not public. After checking that you may use a file, we send it through an address that works only for a short time.",
            "Sign-in tokens are stored in a form that does not reveal the original value.",
          ],
        },
      ],
    },
    {
      id: "contact",
      title: "Contact",
      blocks: [
        {
          type: "list",
          items: [
            { label: "Privacy officer", text: `Jibeom Choi (operator of ${SERVICE_NAME})` },
            { label: "Email", text: CONTACT_EMAIL },
          ],
        },
        {
          type: "p",
          text: "In Korea, you can also get advice on privacy violations from the Personal Information Infringement Report Center (dial 118, privacy.kisa.or.kr).",
        },
      ],
    },
    {
      id: "change",
      title: "Changes to this policy",
      blocks: [
        {
          type: "p",
          text: "If we change this policy, we will announce it on this page 7 days before the change takes effect. We will announce important changes 30 days before.",
        },
      ],
    },
  ],
};

import { SERVICE_NAME } from "../../shell/formationBrand.js";
import { CONTACT_EMAIL } from "../formationContact.js";

/** 이용약관의 영어 번역. ko/terms.js 를 고치면 같이 고친다 */
export const terms = {
  title: "Terms of Service",
  effectiveDate: "December 25, 2026",
  intro: "This is a translation. If it differs from the Korean version, the Korean version applies.",
  summary: [
    { title: "Free", text: "The app and the website are free to use." },
    { title: "What you make is yours", text: "You own your projects and notes." },
    { title: "Only audio you may use", text: "Getting permission to share it or perform to it is up to you." },
  ],
  sections: [
    {
      id: "purpose",
      title: "Purpose",
      blocks: [
        {
          type: "p",
          text: `These terms set out what the operator and users agree to when using the ${SERVICE_NAME} app and website (the "Service"). By using the Service, you agree to these terms.`,
        },
      ],
    },
    {
      id: "service",
      title: "What the Service provides",
      blocks: [
        {
          type: "list",
          items: [
            "An editor for creating dance formations and paths and playing them in time with music",
            "In the app, watching practice videos together with formations, and playing audio and video on their own",
            "Saving projects and audio to the cloud to continue on several devices",
            "Viewing projects together through a view link or a team",
          ],
        },
        {
          type: "p",
          text: "The Service is free. Projects made in the app can be saved and used on the device without signing in. You need an account only for cloud features.",
        },
      ],
    },
    {
      id: "account",
      title: "Accounts",
      blocks: [
        {
          type: "list",
          items: [
            "You create an account by signing in with Kakao, Google or Apple. You must be at least 14 years old.",
            "Your account is for you only. You may not lend it or transfer it to anyone else.",
            "Linking a club account is optional. You can link one club account to an account and unlink it at any time.",
            "If you think someone else is using your account, change your password with the company you sign in with and tell us right away.",
          ],
        },
      ],
    },
    {
      id: "content",
      title: "What you create and upload",
      blocks: [
        {
          type: "p",
          text: "You own the projects, notes, audio and anything else you create or upload. The operator handles them only as far as needed to provide the features you use, such as saving, sending and sharing, and does not use them for any other purpose.",
        },
        {
          type: "p",
          text: "Please add only audio and video you have the right to use. You are responsible for getting the permission needed to share them with others or use them in a performance. If a rights holder asks, we may notify the person who uploaded the audio and delete it.",
        },
      ],
    },
    {
      id: "share",
      title: "Sharing",
      blocks: [
        {
          type: "list",
          items: [
            "People who receive a view link can sign in to see the project, its notes and its audio.",
            "When you stop sharing, links you have already sent stop working.",
            "Team projects are visible to the members of that team. The team decides who can edit.",
          ],
        },
      ],
    },
    {
      id: "duty",
      title: "What you must not do",
      blocks: [
        {
          type: "list",
          items: [
            "Use another person's account or personal data without permission",
            "Upload or distribute other people's work without permission",
            "Upload or share content that breaks the law or harasses others",
            "Damage the Service, or send an excessive number of requests by automated means",
          ],
        },
      ],
    },
    {
      id: "storage",
      title: "Storage",
      blocks: [
        {
          type: "list",
          items: [
            "Projects, audio and video saved on your device are deleted together with the app and cannot be restored.",
            "Projects deleted from the cloud are kept in Trash and are erased after the period you set.",
            "Please keep a separate copy of important projects as a file, using Export in the editor.",
          ],
        },
      ],
    },
    {
      id: "stop",
      title: "Changes to and end of the Service",
      blocks: [
        {
          type: "p",
          text: "Features may be added or changed. The Service may stop for a while because of maintenance or a fault. We will announce maintenance in advance when we know about it.",
        },
        {
          type: "p",
          text: "If we end the Service, we will announce it 30 days before and let you move your cloud projects to a device or a file during that time.",
        },
      ],
    },
    {
      id: "limit",
      title: "Restrictions and leaving",
      blocks: [
        {
          type: "p",
          text: "If you break these terms, we may tell you the reason and restrict your account or sharing features. When something must be stopped urgently, we will tell you after restricting it. If you disagree with a restriction, please write to our contact email.",
        },
        {
          type: "p",
          text: "You can stop using the Service at any time by deleting your account in the app or on the web.",
        },
      ],
    },
    {
      id: "liability",
      title: "Limits of liability",
      blocks: [
        {
          type: "p",
          text: "The operator works to provide the Service reliably. However, because the Service is free, the operator is not liable, as far as the law allows, for losses caused by network failures, device faults or users' mistakes, unless the operator acted intentionally or with gross negligence.",
        },
        {
          type: "p",
          text: "Disputes between users or with other people over content that a user shared must be settled by the people involved.",
        },
      ],
    },
    {
      id: "change",
      title: "Changes to these terms",
      blocks: [
        {
          type: "p",
          text: "If we change these terms, we will announce it on this page 7 days before the change takes effect, or 30 days before if the change is unfavorable to users. If you do not agree to the new terms, you can delete your account and stop using the Service.",
        },
      ],
    },
    {
      id: "law",
      title: "Governing law",
      blocks: [
        {
          type: "p",
          text: "The laws of the Republic of Korea apply to these terms. If a dispute arises, the parties first try to settle it by discussion. If that fails, it is heard by the court determined under the Korean Civil Procedure Act.",
        },
      ],
    },
    {
      id: "contact",
      title: "Contact",
      blocks: [{ type: "list", items: [{ label: "Email", text: CONTACT_EMAIL }] }],
    },
  ],
};

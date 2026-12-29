import { SERVICE_NAME } from "../../shell/formationBrand.js";
import { CONTACT_EMAIL } from "../formationContact.js";

/** 계정 삭제 안내의 영어 번역. ko/deleteAccount.js 를 고치면 같이 고친다 */
export const deleteAccount = {
  title: "Delete account",
  intro: `This deletes the account you use in the ${SERVICE_NAME} app and website, and everything you saved to the cloud with it.`,
  sections: [
    {
      id: "how",
      title: "How to delete it",
      blocks: [
        {
          type: "list",
          items: [
            { label: "App", text: "Settings › Delete account" },
            { label: "Web", text: "Sign in and use the Delete account button on this page, or My account at the top right › Delete account" },
            {
              label: "If you can't sign in",
              text: `Write to ${CONTACT_EMAIL} and include the email address you signed in with. We will confirm that it is you and delete the account.`,
            },
          ],
        },
      ],
    },
    {
      id: "gone",
      title: "Deleted right away",
      blocks: [
        {
          type: "list",
          items: [
            "Account information: the member ID from the company you signed in with, your name, your email address and the sign-ins on all devices",
            "My projects, including those in Trash and previous versions",
            "Audio uploaded to your projects, and their view links",
          ],
        },
        { type: "p", text: "Deleted items cannot be restored." },
      ],
    },
    {
      id: "kept",
      title: "What stays",
      blocks: [
        {
          type: "list",
          items: [
            { label: "Saved on your device", text: "Projects, audio and video in the app exist only on the device and stay there. Deleting the app deletes them." },
            { label: "Team projects", text: "They stay with the team because the team shares them." },
            { label: "Linked club account", text: "Only the link is removed. The club account and the projects made with it stay." },
            { label: "Access records", text: "Records kept by the companies that host our server are deleted after the periods they set." },
          ],
        },
      ],
    },
    {
      id: "part",
      title: "Deleting only part of your data",
      blocks: [
        {
          type: "list",
          items: [
            { label: "One project", text: "Delete it from the list, then choose Delete forever in Trash. Its audio is deleted too." },
            {
              label: "Sign-in methods",
              text: "Disconnect one in the app's Settings or on the web under My account › Sign-in methods. The member number and email from that company are deleted.",
            },
            { label: "Club account link", text: "You can unlink it in the app's settings or under My account on the web." },
          ],
        },
      ],
    },
  ],
};

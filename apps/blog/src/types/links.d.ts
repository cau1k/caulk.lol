declare module "virtual:links-template" {
  const template: ReturnType<typeof import("../../plugins/links").compileLinksTemplate> | null;
  export default template;
}

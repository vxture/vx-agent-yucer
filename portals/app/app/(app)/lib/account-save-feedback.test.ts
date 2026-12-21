import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Parser } from "htmlparser2";
import { accountSaveFailure, AccountSaveFeedback, type AccountSaveContext } from "../components/account-save-feedback";
import { MessagesProvider } from "./i18n/provider";
import { NativeSaveFailure } from "./xiaoyu-native-save";
import { ssrText } from "./ssr-text.test-helper";

function render(error:unknown,locale:"en-US"|"zh-CN"="en-US",context:AccountSaveContext="native",pending=false) {
  return renderToStaticMarkup(h(MessagesProvider,{locale,children:h(AccountSaveFeedback,{failure:accountSaveFailure(error,context,pending)})}));
}

test("registration transport failures show a warning and next action without technical diagnostics in both languages", () => {
  for(const locale of ["en-US","zh-CN"] as const){
    const html=render(new NativeSaveFailure("unknown",{stage:"http",status:503,code:"COPILOT_EXECUTION_EXECUTION_UNAVAILABLE"}),locale);
    const nodes:Array<{tag:string;attrs:Record<string,string>}> = [];
    const parser=new Parser({onopentag(tag,attrs){nodes.push({tag,attrs});}});
    parser.write(html);parser.end();
    assert.ok(nodes.some(node=>node.attrs.role==="alert"&&node.attrs["data-registration-save-feedback"]==="unknown"));
    assert.ok(!nodes.some(node=>node.tag==="details"||node.tag==="code"));
    assert.match(html,/bg-warning-muted/);
    assert.doesNotMatch(html,/bg-success-muted|bg-destructive-muted/);
    const text=ssrText(html);
    assert.match(text,locale==="en-US"?/Registration result needs checking/:/\u767b\u8bb0\u7ed3\u679c\u5f85\u6838\u5bf9/);
    assert.match(text,locale==="en-US"?/Check and complete registration/:/\u6838\u5bf9\u5e76\u5b8c\u6210\u767b\u8bb0/);
    assert.doesNotMatch(text,/"stage"|"status"|"code"|COPILOT_EXECUTION|503/);
    assert.doesNotMatch(html,/data-radix-toast|duration=/);
  }
});

test("only an unknown native request with a retained snapshot offers original-request verification", () => {
  for(const locale of ["en-US","zh-CN"] as const){
    const typed=new NativeSaveFailure("unknown",{stage:"http",status:503,code:"COPILOT_EXECUTION_EXECUTION_UNAVAILABLE"});
    for(const text of [ssrText(render(typed,locale)),ssrText(render(Error("native_save_unknown"),locale,"native",true))])
      assert.match(text,locale==="en-US"?/continue the same request/:/\u7ee7\u7eed\u672c\u6b21\u767b\u8bb0/);
    for(const context of ["ordinary","native"] as const){
      const text=ssrText(render(Error("unexpected"),locale,context));
      assert.doesNotMatch(text,locale==="en-US"?/check the original request|confirm again/:/\u6838\u9a8c\u539f\u8bf7\u6c42|\u518d\u6b21\u786e\u8ba4/);
      assert.match(text,locale==="en-US"?/Do not submit again/:/\u8bf7\u52ff\u518d\u6b21\u63d0\u4ea4/);
    }
    const refused=ssrText(render(Error("native_save_refused"),locale,"ordinary"));
    assert.doesNotMatch(refused,locale==="en-US"?/receipt|original request/:/\u56de\u6267|\u539f\u8bf7\u6c42/);
  }
});

test("task-review sync and refresh failures describe drafts without business receipt or customer-list advice", () => {
  for(const locale of ["en-US","zh-CN"] as const){
    for(const error of [Error("form_sync_failed"),Error("refresh_failed"),new NativeSaveFailure("unknown",{stage:"http",status:503,code:"POLICY_DENIED"})]){
      const html=render(error,locale,"draft"),text=ssrText(html);
      assert.match(text,locale==="en-US"?/Draft sync/:/\u8349\u7a3f\u540c\u6b65/);
      assert.doesNotMatch(text,locale==="en-US"?/receipt|customer list|confirm again|original request/:/\u56de\u6267|\u5ba2\u6237\u6e05\u5355|\u518d\u6b21\u786e\u8ba4|\u539f\u8bf7\u6c42/);
      assert.doesNotMatch(html,/data-native-save-diagnostic/);
      assert.match(html,/data-save-context="draft"/);
    }
  }
});

test("registration rejection and unknown errors never display raw exceptions or unlisted diagnostics", () => {
  const secret="PRIVATE_CUSTOMER_ID_TOKEN_URL_BODY";
  const rejected=render(new NativeSaveFailure("refused",{stage:"http",status:409,code:"COPILOT_EXECUTION_NATIVE_FORM_CHANGED"}));
  assert.match(ssrText(rejected),/Registration incomplete/);
  assert.doesNotMatch(ssrText(rejected),/Registration result needs checking/);
  const raw=render(Object.assign(Error(secret),{body:secret,url:secret,diagnostic:{stage:"http",status:503,code:secret}}));
  assert.match(ssrText(raw),/Registration result needs checking/);
  assert.doesNotMatch(raw,new RegExp(secret));
  assert.doesNotMatch(raw,/data-native-save-diagnostic/);
  const injected=render(new NativeSaveFailure("unknown",{stage:"http",status:503,code:secret,body:secret} as never));
  assert.doesNotMatch(injected,new RegExp(secret));
  assert.doesNotMatch(ssrText(injected),/"code"|"stage"|503/);
  assert.match(rejected,/bg-destructive-muted/);
  assert.doesNotMatch(rejected,/bg-warning-muted|bg-success-muted/);
  assert.equal(renderToStaticMarkup(h(MessagesProvider,{locale:"en-US",children:h(AccountSaveFeedback,{failure:null})})),"");
});

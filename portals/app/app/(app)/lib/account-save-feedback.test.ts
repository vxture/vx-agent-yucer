import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Parser } from "htmlparser2";
import { AccountSaveFeedback } from "../components/account-save-feedback";
import { MessagesProvider } from "./i18n/provider";
import { NativeSaveFailure, nativeSaveFeedback } from "./xiaoyu-native-save";
import { ssrText } from "./ssr-text.test-helper";

function render(error:unknown,locale:"en-US"|"zh-CN"="en-US") {
  return renderToStaticMarkup(h(MessagesProvider,{locale,children:h(AccountSaveFeedback,{failure:nativeSaveFeedback(error)})}));
}

test("registration failure feedback renders a persistent alert and safe optional details in both languages", () => {
  for(const locale of ["en-US","zh-CN"] as const){
    const html=render(new NativeSaveFailure("unknown",{stage:"http",status:503,code:"COPILOT_EXECUTION_EXECUTION_UNAVAILABLE"}),locale);
    const nodes:Array<{tag:string;attrs:Record<string,string>}> = [];
    const parser=new Parser({onopentag(tag,attrs){nodes.push({tag,attrs});}});
    parser.write(html);parser.end();
    assert.ok(nodes.some(node=>node.attrs.role==="alert"&&node.attrs["data-registration-save-feedback"]==="unknown"));
    assert.ok(nodes.some(node=>node.tag==="details"&&!("open" in node.attrs)));
    assert.ok(nodes.some(node=>node.tag==="code"&&"data-native-save-diagnostic" in node.attrs));
    const text=ssrText(html);
    assert.match(text,locale==="en-US"?/Registration result unverified/:/\u767b\u8bb0\u7ed3\u679c\u5c1a\u672a\u6838\u5b9e/);
    assert.match(text,locale==="en-US"?/Keep this page/:/\u8bf7\u4fdd\u6301\u5f53\u524d\u9875\u9762/);
    assert.match(text,/"stage":"http","status":503,"code":"COPILOT_EXECUTION_EXECUTION_UNAVAILABLE"/);
    assert.doesNotMatch(html,/data-radix-toast|duration=/);
  }
});

test("registration rejection and unknown errors never display raw exceptions or unlisted diagnostics", () => {
  const secret="PRIVATE_CUSTOMER_ID_TOKEN_URL_BODY";
  const rejected=render(new NativeSaveFailure("refused",{stage:"http",status:409,code:"COPILOT_EXECUTION_NATIVE_FORM_CHANGED"}));
  assert.match(ssrText(rejected),/Registration request refused/);
  assert.doesNotMatch(ssrText(rejected),/Registration result unverified/);
  const raw=render(Object.assign(Error(secret),{body:secret,url:secret,diagnostic:{stage:"http",status:503,code:secret}}));
  assert.match(ssrText(raw),/Registration result unverified/);
  assert.doesNotMatch(raw,new RegExp(secret));
  assert.doesNotMatch(raw,/data-native-save-diagnostic/);
  const injected=render(new NativeSaveFailure("unknown",{stage:"http",status:503,code:secret,body:secret} as never));
  assert.doesNotMatch(injected,new RegExp(secret));
  assert.match(ssrText(injected),/"code":"unknown"/);
  assert.equal(renderToStaticMarkup(h(MessagesProvider,{locale:"en-US",children:h(AccountSaveFeedback,{failure:null})})),"");
});

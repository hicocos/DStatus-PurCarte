import { useContext, useCallback } from "react";
import { ConfigContext } from "./ConfigContext";
import type { ConfigContextType } from "./ConfigContext";
import { defaultTexts, otherTexts } from "./locales";
import { useTranslation } from "react-i18next";

/**
 * 安全地获取嵌套对象的属性
 * @param obj 要查询的对象
 * @param path 属性路径
 * @param defaultValue 如果解析值为 undefined，则返回此值
 * @returns 解析后的值
 */
const get = (obj: any, path: string, defaultValue: any = undefined) => {
  const keys = path.split(".");
  let result = obj;
  for (const key of keys) {
    result = result?.[key];
    if (result === undefined) {
      return defaultValue;
    }
  }
  return result;
};

type Paths<T, P extends string = ""> = T extends object
  ? {
      [K in keyof T]: T[K] extends object
        ? Paths<T[K], `${P}${Exclude<K, symbol>}.`>
        : `${P}${Exclude<K, symbol>}`;
    }[keyof T]
  : never;

type MergedTexts = typeof defaultTexts & typeof otherTexts;
type LocaleKeys = Paths<MergedTexts>;

/**
 * 使用全局配置 Hook，用于获取当前应用配置
 * @returns 配置对象（合并了默认配置，确保所有属性都有值）
 */
export function useAppConfig(): ConfigContextType {
  return useContext(ConfigContext);
}

/**
 * 使用本地化文本 Hook（桥接 i18next）
 * 优先级：i18next 翻译 > 自定义文本覆盖 > locales.ts 默认值
 * @returns t 函数用于获取翻译文本，i18n 实例用于语言切换
 */
export function useLocale() {
  const { texts } = useAppConfig();
  const { i18n, t: translate } = useTranslation();

  const t = useCallback(
    (key: LocaleKeys | (string & {}), params?: Record<string, string | number>): string => {
      // 使用 i18next 翻译（已包含 JSON locale + customTexts 覆盖）
      const result = translate(key as string, params as any);

      // 如果 i18next 返回了 key 本身（未找到翻译），回退到 texts 对象
      if (result === key) {
        const text = get(texts, key, key);
        if (typeof text !== "string") return key as string;
        if (params) {
          return Object.entries(params).reduce(
            (acc, [paramKey, paramValue]) =>
              acc.replace(new RegExp(`\\{${paramKey}\\}`, "g"), String(paramValue)),
            text
          );
        }
        return text;
      }

      return result as string;
    },
    [texts, translate]
  );

  return { t, i18n };
}

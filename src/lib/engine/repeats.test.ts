import { describe, expect, it } from "vitest";
import { repeats } from "./repeats";

describe("repeats", () => {
  const smoke = "Còn mây là khói đó, khói bay lên cao rồi tụ lại thành mây";
  it.each([
    ["vi", "sông với biển đâu có bay hơi", "Sông với biển hổng có bay hơi"],
    ["vi", "nước mưa chảy ra sông", "nước mưa chảy ra sông, hổng có biến mất"],
    ["vi", "nước bay hơi", "nước bay hơi vào không khí"],
    ["en", "plants can't make food", "A plant can't make food, so it eats the soil"],
    ["vi", "mây là khói á bạn", smoke],
    ["vi", "nước rơi vào hồ", "nước rớt vô hồ nè"],
    ["en", "The plants eat soil!", "Plants eat the soil, that's their food"],
    // "Not X they Y", typed with no comma: Y was stated.
    ["en", "clouds are tiny drops of water", "clouds are not smoke they are tiny drops of water"],
    ["en", "clouds are water", "clouds are not smoke its water"],
    ["en", "plants make their own food", "wait no plants dont eat dirt they make their own food"],
    ["en", "plants eat sunlight", "plants don't eat soil they eat sunlight"],
    ["en", "the rain goes into the river", "the rain does not disappear it goes into the river"],
    ["en", "clouds are water drops", "no clouds are not cotton clouds are water drops"],
    ["en", "they drink water", "no they do not eat soil they drink water with the roots"],
    ["en", "clouds are not smoke", "clouds are not smoke they are tiny drops of water"],
    ["vi", "mây là hơi nước lạnh", "mây không phải là khói nó là hơi nước lạnh"],
    ["vi", "mây là hơi nước lạnh", "mây hổng phải khói đâu nó do hơi nước lạnh tụ lại"],
    ["vi", "cây tự làm thức ăn", "cây có ăn đất đâu nó tự làm thức ăn mà"],
    ["vi", "nước mưa chảy ra sông", "nước mưa hổng có biến mất nước mưa chảy ra sông"],
    ["vi", "hơi nước gặp lạnh", "à không phải khói đâu hơi nước bay lên cao gặp lạnh thì thành mấy hạt nước nhỏ xíu"],
    ["vi", "cây ăn ánh sáng", "cây không ăn đất nó ăn ánh sáng á"],
    ["vi", "mây hổng phải khói", "mây hổng phải khói nó là hơi nước lạnh"],
  ] as const)("%s: %s", (lang, text, earlier) => expect(repeats(text, earlier, lang)).toBe(true));

  it.each([
    ["vi", "mây không phải là khói", smoke],
    ["vi", "mây là bông gòn", smoke],
    ["vi", "mây hả", smoke],
    ["en", "plants do not eat soil", "Plants eat the soil, that's their food"],
    ["en", "plants eat rocks", "Plants eat the soil, that's their food"],
    ["en", "plants don't eat soil", "Plants eat the soil, that's their food"],
    // A denial, and then its opposite.
    ["vi", "Sông với biển có bay hơi á", "Sông với biển hổng có bay hơi"],
    ["vi", "Sông với biển hổng có bay hơi", "Sông với biển có bay hơi á"],
    ["vi", "cây có ăn đất đâu", "cây có ăn đất"],
    ["vi", "nước mưa hổng chảy ra sông", "nước mưa chảy ra sông, hổng có biến mất"],
    ["vi", "mây là bông gòn", "mây là khói, hổng phải bông gòn"],
    ["en", "actually plants make food", "plants can't make food"],
    ["en", "plants can't make food", "plants make food"],
    ["en", "clouds are smoke", "clouds are not smoke they are tiny drops of water"],
    ["en", "clouds are not tiny drops of water", "clouds are not smoke they are tiny drops of water"],
    ["en", "plants eat soil", "plants don't eat soil they eat sunlight"],
    ["en", "plants don't eat sunlight", "plants don't eat soil they eat sunlight"],
    ["en", "hot air sinks", "hot air does not sink it rises cold air does not rise it sinks"],
    ["vi", "mây là khói", "mây không phải là khói nó là hơi nước lạnh"],
    ["vi", "mây hổng phải hơi nước lạnh", "mây không phải là khói nó là hơi nước lạnh"],
    ["vi", "cây ăn đất", "cây có ăn đất đâu nó tự làm thức ăn mà"],
    ["vi", "cây ăn đất", "cây có ăn đất đâu tự làm thức ăn mà"],
    ["vi", "cây không tự làm thức ăn", "cây không ăn đất nó tự làm thức ăn"],
    ["vi", "nước mưa biến mất", "nước mưa hổng có biến mất nước mưa chảy ra sông"],
    // A new subject inside what is denied does not end it.
    ["en", "they eat soil", "I don't think they eat soil"],
    ["en", "plants eat soil", "it is not true plants eat soil they drink water"],
    ["en", "they eat soil", "plants grow not because they eat soil"],
    ["en", "they eat soil", "soil is not something they eat with their roots"],
    ["en", "it lifts water", "the sun does not make it lift water"],
    ["vi", "nó ăn đất", "không phải cây nó ăn đất"],
    ["vi", "nó bay hơi", "ban đêm không làm nó bay hơi"],
    ["vi", "nó ăn đất", "mình không nghĩ cây nó ăn đất"],
    ["vi", "nó hút đất", "đất không phải thứ nó hút vô"],
  ] as const)("not %s: %s", (lang, text, earlier) => expect(repeats(text, earlier, lang)).toBe(false));
});

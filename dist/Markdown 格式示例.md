# 轻墨 · Markdown 示例

**青松岭观测日记**　·　按住 `Ctrl` 单击链接或下图，可跳转到对应章节。

[![日出时的青松岭观测站](<示例图片/青松岭 晨光.svg> "跳到气温曲线")](#气温曲线)

[气温曲线](#气温曲线)　·　[照片与链接](#照片与链接)　·　[任务清单](#任务清单)　·　[Java 代码](#java-代码块)　·　[快捷键](#常用快捷键)

## 照片与链接

清晨六点，第一束阳光落在观测台的屋顶上。上方的日出插画来自文档旁的 `示例图片` 文件夹，下方的折线图直接嵌在这份文档里。

| 链接写法 | 可以点击的示例 |
| :--- | :--- |
| 文内锚点 | [跳到观测记录表](#观测记录表) |
| 带标题的网页链接 | [Markdown 语法速查](https://commonmark.org/help/ "CommonMark") |
| 引用式链接 | [跳到温度计][温度计] |
| 自动链接 | <https://commonmark.org/> |

[温度计]: #六级标题-·-温度计

直接输入的网址也会显示为链接，比如 https://commonmark.org/help/

---

## Java 代码块

第一行写 `` ```java ``，中间写代码，最后一行写 `` ``` ``。

```java
public class Weather {
    public static void main(String[] args) {
        double[] temps = {12.5, 16.0, 21.5, 18.0};
        double sum = java.util.Arrays.stream(temps).sum();
        System.out.printf("平均气温 %.1f °C%n", sum / temps.length);
    }
}
```

**输出示例**

```text
平均气温 17.0 °C
```

---

## 气温曲线

清晨，山脊还藏在雾里。到了下午两点，石阶已经晒暖，四次读数中最高的一次出现在这时。

![气温折线图，清晨 12.5 度，上午 16 度，下午 21.5 度，傍晚 18 度](data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAqgAAAC2CAYAAAAV+3+eAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAABfdSURBVHhe7d3/r2RlfQfw/hf9obFNk/aXpolNf9CQ1B9M02pjYtNEaFOxif0WNqWL1KrIl2UVEHdF6y7BhUhhKQiyLmWBJYquaFGWgEhh/QK6Xei6WReWjUJsmv52ms+YZ3juM2fmnJl7Z+acmdcPr+y95zzzzL13zs593+d5zuf5lV/83/9WAADQFb9SHgAAgGUSUAEA6BQBFQCAThFQAQDoFAEVAIBOEVABAOgUARUAgE4RUAEA6BQBFQCAThFQAQDoFAEVAIBOEVABmKsj33+munj/TdWvbvvzgXftvmpwrGwXXnn9Z4Pz0e6J4z8cOZ/bd+TwsM9c2S536Omjw3bxcd359PxJPE/ZDpgvARWAuSoDZHLs1Isb2uXhMcwjoKbnjYCct41g/L59u0b6CnG87AeYLwEVgLmKgJfC6ImzZ4bBLx+ZrAubbQNqU7vcuIC6+6EDG76uCKxxPNrGubIfYL4EVAAWKo1UlgE1jt/5+JHWATUtG2hql6ub4o8wmo4Jo9ANAioACxMjkpMCaBybdD5XTsnH2tGmx9RJo6mhXHYALIeACsBC5OEzRj/L82WbprBZBtQklhGUbSfJlxeU54DlEFABmLt8av3KA7cP13iWpgmo4x437V33+bICI6jQDQIqAHNVt+5znFkDaqhb29pGvuxg2scC8yGgAjA3+Q1IMVJZni/NGlDzxzWF4Dp57dP4OtMIb/TrxilYPAEVgLnJg2OpbrRyXEDNy1Ol42V/IYJm2Wcb+ShqSR1UWDwBFYC5qatvmmw2oJY3SU1a29pGPEf08dYd24d9RuBtM/ILbC0BFQCAThFQAQDoFAEVAIBOEVABAOgUARUAgE4RUAEA6BQBFYDeevLEC9WR7z9TfetH3xs5B/SXgApA70QgPW/nBzbUQf3dD/99dfjZJ0faAv0joALQKxFOy6L/uTse++rIY4B+EVAB6I1zv3i9+v0r/mFDIH33p6+ufn37hcPPf/uf3l+9+OqZkccC/SGgAtAb+ehphNLnTr44OH76tXODKf507p6j3xh5LNAfAioAvfDCT39S/e2tnxmG0G237d1wfsfBO4bnfu3ivxyMrF72xX8dTPm7iQr6RUAFoLMiWEbIfOOGqAuGITRGTGPKP7V9xycv3zD1X+ft136o+pvPf6a64fCXBnf/n/75uZHnBJZPQAWgM2LtaIx4RoiMtaRlwCydt/OS6rpDd1fn77lm5FxbEXRjtPW6B+6p/v07366eO3li5OsCFktABWCpopZpjGi2GQH903/5WPUXn7t+5Hjuov03Vk+dOl4dfObx6vL79lfvvXlX9baPf3CkXZMIrZfeeXN1y6MPD0Zby68bmB8BFYCFimn5GKncdvuNG25sqvM7H/676v23fqa6/ejXqudfPV2deO2VgZ2H7qretP29I+2jbd6uFKH1hkfuq7bfta9656euqO1jklhqcOHndg1GWyO0qhYA8yGgAjB3MW2+95FD1QV7rh0JfaU/vP4jgwD65ee/OxIwc99+6fnqEw/fOxglbdN+nEd/fGwQgKOfGKH9vcu3jXxNk8RShBht3XHfvw2qB8SIcPn9A9MRUAGYi9jVKW5wKuuWln7r0vcPpuFv/PqDg6n5MkAuw7MvvzQYbY3gG6OyEZrLr7tJLFmIUeII5jHamt/QBUwmoAKwJWK6O9ZrxhR4Xji/zluu3j6YZn/g2JMj4bDL4uuNIP3P9946WCIQ4br83iaJsB6jyLFEIAJ8lM4qf46AgArAJkQZqJjajvJNZRjLxVrP82+8brD+M6bmy+DXZ/H9fOGpbwyWCMT3GOG7/P4niTCvZitsJKAC0FrUDY11ljF13VQGKtZyxh315Q1O6yC+31giEGtk42cQo63lz6eJmq2sMwEVgIniBqe2ZaAiiEUoixuPytDGK4MbuW75jy8PRltnWSKgZivrQkAFYINUBipqgDbd4JTKQEXoihuLykBGs7Jm67RLBIKarawaARWAwc06EW7alIGKovdxk9CsZZ1op6zZWr4OTaJmaywRULOVPhJQAdZUKgP1xj739eIGp66VgVpXZc3WGMEuX69JUs3WCK1qts7XK6//rHrX7qsGP/cnjv9w5Py+I4eHr8tbd2wffF62KUWbaJse0zRafujpo8PniI/rzqevMWnzdSyCgAqwJqbZ5z6VgYq708uQRLeUNVtn2dY11hfHEgE1W7dGHgxDGVB3P3Rg5DUIk8JhHmgn9Z2L88dOvTh4TePjdDzC8/v27RrpK8Txsp9lWHhAfensmeqF0ycBWICHnnmiuuyeW6s/2HnpyC+iUozIxQ1Oq1YGal2VNVun3db1zR+9qHrPZ68ZXD93PPZI9c0fPDtyfTHq+ge+OPKzfPDpxze0Scf3fuX+wedX3nv74PPz93x8pL/wny/9eMNj4vM/+sRlg8//+pYbRtrnz/O17z1dffHoNwYfp+Pp+UJ8vdFfHI+2ca7sJ0R+KzPdPC08oAIwP3kZqDb73K9rGah1VdZsnXZb11SzNWrfqtlaL0Y6YxTyzsePDH9u5ShnmqZPx9MI58X7bxrpL0S71Fc6lvdftk/qpvhj9DQdi5Hc8jFdIaAC9Nw89rlnfZQ1W2fZ1jVqtsYfRWq2viEPlWVATYE0guqVB94YzYzp+LKfkKb3Y71oXf9l+0nSc096vi4QUAF6qG0ZqLTPvTJQTGsrarambV3XsWbrpIB64uyZkZuTYvQ0RjfLfkIKqPn60FkDar6WtTzXJQIqQA+kMlBt9rlPZaD6ts893ZfXbJ1lW9eQtnVd9Zqt4wJqPsUe0/RxLo2ijrtBaStHUPOlAUZQAZha2ue+TRmoVd3nnn5INVtn3dZ1FWu2jguodcEyP1YXGvO1pOlYCpqxTKBsP0n0n/qaVDVg2QRUgI6IdXtty0Clfe6VgaKr8pqtEVrXrWZrm4CaRpDzafeY/i/7imPpfATTvMZqjL6W7ZvkywtSf3E8vrau3DgloAIsUfzSbbvPfSoDZZ97+iqv2Rpro1e5Zuu4gBrK9adJmuLPA2l6bKxRLduHukDbJB9FLY1bZrBoAirAAuX73LcpA2Wfe9ZBqtmatnWdtmZr3CwY67NjtDV2SIs12+X/vUWbFFBjxDK/ez/tJJVGMusCavmYCLl1ywHaiueI/lLJq9RnjKiWbZdBQAWYs2nKQMWIUkyJKgPFustrtsbsgZqt60VABZiDtvvcpzJQ9rmHZnnN1phdmKVmaywRULO1+wRUgC2Q9rlvUwYq7XMfv2jLX8DA9FLN1rSt67Q1W2OJwDrXbO0iARVgRqkMVOyiU/7CKykDBYu12ZqtaYnAOtRs7SIBFaClafa5T2Wg7HMP3ZJv6zpLzdb4g3TVarZ2kYAKMEG6walNGai0z70yUNAv8X8239Z12pqt8Qdrn2u2dpGACpDJy0C12edeGShYTalma4TWWWu2RmjdypqtEXyjn3WoSCCgAmsv3+e+/AVTss89rLf4vx/ryWet2RqVPaat2RqBtKwIEqO28fiy7aoQUIG1FKMQbcpA5fvcKwMF1ImbH9O2rrPUbE3butbVbI2Py/a5aF++v60CARWWKN9PudxpJJ2P3UXynT4OPX10pF0ubx//Nt15Gv1N6juOldvyxXOU7boulYFqs899KgNln3tgVqlma6xLn7Vm6x9f/9HqNz/wVxuORZDNS9nF+9kq3qgloMKS5MEw1AXUMhiGSeEwzpXtx/WdxPnYLi+CbHycjkc4jj2Zy75CV/ZqbpL2uW9TBso+98AiRM3W2Jhj2pqtEUqfO/nLrU1Pv3ZuQyWRuDGrfP/rOwEVlqAuSJYhMm+T78U8bu/lOJfax17K+ejsxftvGmmfxPm6gLr7oQPD/vI9oqNtnCv76YK4AaFtGai0z70yUMCyxfKhtK3ruJqt227bu+H9bsfBO4bnYj1r+X7YdwIqLEEEvhiFjCCZ3mDKgJqm6eum3evE41Nf6Vjef9k+qZviz8NuV8NoMs0+96kMlH3ugT742INfGL5/xR/deRWAvPRd3ORZvjf2nYAKS5SHyjygnjh7Zng8QmMKqxFq00hmKY24xqhpXf9l+0nSaGoYN2K7THHnatsyUPa5B/oqSl3lVQLO23lJdd2hu6vz91yz4b1uFbdmFVBhicYF1Px4adz6zxRQ8/OzBtR8eUF5bhnyMlBt97lXBgpYBVFBpHyfy8Uf6+V75ioQUGGJ2gTUmKaPY/l0fYywln1t5Qhq/lzLGkFtu899XgbKPvfAKoqlSXX1VmO9/WaL/3eVgApLNC6g5lP8TW2TfC1pOpaCZiwRKNtPEqE09TWpasBWSvvctykDZZ97YN3EH+BRaWTn/XcNqpOs+naqAios0aTQmdadpoDYNO2eh9ryLv4rD9w+0r5JXuIq9RfH4+vcqhunUhmoNvvcRzkWZaCAdffy/7w28l66igRUWKJJATW/USmXAmseSNNjo5xU2T7ULQloko+ilsatg20yzT73qQyUfe4B3iCgAnM3KaCG/A7++Defbq8LqDHKGaOl6XiMgm5mDWk8R/SX72QVfaZ1sW3EDU5ty0Clfe6VgQKoJ6ACzCjKQLXd514ZKID2BFSAlvJ97tuWgbLPPcD0BFSACeIGpzZloELa514ZKIDNEVABMqkMVNt97pWBAth6Aiqw9tI+9+/+9NUjIbRkn3uA+RNQgbUzTRmotM+9MlAAiyOgAr0Ua0OjhmpsFVqeqzPNPvepDJR97gGWQ0AFeiUCaVnWKdaKRsmnurZty0DZ5x6gOwRUoDcicJbhMnfjVx8YloFqu8+9MlAA3SOgAr0Q60bL9aJxU1PTdH0ulYGyzz1AtwmoQC/ko6cRSp87+cutTU+/dm5sOSj73AP0k4AKdFLcBBX1SKNIfoyU/sYlb4yUbrtt74a2Ow7esSGUXn7ffmWgAHpMQAWWKqbu4278qEMaxfHf8cnLR0ZCf+mC4ccxYhqPS33kj4kbnco3OgD6RUAFFiZKPcXd9tc9cM+g3FO5pnQa5+28pLru0N3V+Xuu2XDc+lKA/hNQgbmINaNxR32aop/mZqYQd9nHTU0xXR9biUbwjNHRsl0u7sov3+QA6B8BFdiU2Ls+puhvOPylwRT926/90EhwbBLbh8bNTLGF6MFnHp94Q1O0ibqlZR/x+OdfPT3SHoD+EVCB1mLP+tgiNKboL9hz7di758eJbUPf+akrBrs03fj1B2feqSmK6Ue5qBhdjcDqhiiA1SKgArViVDS2Bo2dmGKKvgybTd5y9fbB7kwRIqMYvh2aAGhLQIU19+KrZwZhNEZFYwempm1B68SoaKz/jFHNmKI31Q7AZgiosEZSbdEIozEq2rQdaClqjEYYjVHRKH5vah2AeRBQYQXltUUvvfPmCbVFx3vbxz9YvffmXYMwGqOiT506PvIGAgDzIKDOyUtnz1QvnD4Jc/fNHzxb3fHYI9Vl99xaveez11Rv/uhFI2FzkrgjPkZFt9+1b1DGKcJo+UYBAIt0/Ozpkd93ixD5rcx087TwgArzUNYWnXaKvq62aPmmAADLZgQVOqisLTrLFP00tUUBoEsE1CV55fWfVe/afdUgSDxx/IcbzkUwuXj/TcOgEe3iWNlHbt+RwyMBJZTtcoeePjpsFx/XnU9fYxLPU7Zjc8raotNu/7lVtUUBoCsE1CXIg2EoA2oZQJJjp14c6SuZJaCmPiP85m0jPL9v366RvkIcL/uhvbK26LTbf6otCsA6EFAXrC5IlgE1QmAKoyfOnhm2mzR6mfot+5ok2tcF1N0PHdjwnBFY43i0jXNlP4wqa4vOsv2n2qIArCsBdcEi8EUAvfPxI8Mg0hQq02jmpICalgQ09ZWrm+KPMJqOCaPtlLVFp93+U21RANhIQF2SCJIpoEwKlTFq2aZdOSUfa0cntR8njaaGSUsK1lFZW3SW7T/VFgWAZgLqkrQJqHmbGCEtz+fKgJrEEoGy7ST5EoTy3Dp54ac/qQ4/++RgVPTCz+2aevtPtUUBYHYC6pI0BdR8+v3KA7cP14G2kfc9aVlAnXzpwbqMoMYU/WZqi8YUvdqiALB1BNQlmRRQ69aGTqvNutU6+ZKCaR/bdWmKfjO1RWOKXm1RAJgvAXVJxgXU/CalGM0sH9dG3vcsATevfRpfQxq9jX77cuNUTNFvprZomqJXWxQAFk9AXZJxATU/XkojmnnpqfTYsm2IoFk+bxv5KGqpi3VQY/vPzdQWje0/1RYFgO4QUJdkXECtq5OaTAqo5U1S065bLcVzRB9v3bF92GcE3llHdbdC2v5zM7VFY/tPtUUBoNsEVDoptv/cTG3RtP2n2qIA0D8CKku32dqisf2n2qIAsDoEVBYmtv/cTG3RoLYoAKw+AZW5UFsUAJiVgMqm5Nt/qi0KAGwFAZXW8u0/1RYFAOZFQF0hMa0eo5lRF7Q8N63oI6bo1RYFABZNQF0BESbLG46iLFOMdpZtS6m2aGz/qbYoANAFAmrPRTgtA2MuRkFT26gtmrb/VFsUAOgqAbXH4galch1oOR3/posvrP5k9xUjYbOJ2qIAwLIIqD2Wj55GKH3u5IuD46dfOzfV6KjaogBAlwioPXbLow8PQ+a22/ZuOLfj4B0jQVRtUQCgDwTUHouboFL4jBHTmPJP5/J6pJd84Wa1RQGA3hBQeyzuwM/Xm56385LqukN3V+fvuWbDyKmRUgCgTwTUnsun+etE+afyRQcA6DIBdQVEDdO6QvqxfaiapABA3wioKyK2Id37yKFq5/13Dfa0V6MUAOgrAXXFxAtavsgAAH0ioK4YARUA6DsBdcUIqABA3wmoK0ZABQD6TkBdMQIqANB3AuqKEVABgL4TUFeMgAoA9J2AumIEVACg7wTUFSOgAgB9J6CuGAEVAOg7AXXFCKgAQN8JqCtGQAUA+k5AXTECKgDQdwLqihFQAYC+E1BXjIAKAPSdgDonL509U71w+uTC/ejlU9Xxs6cBAHor8kyZcRYh8luZ6eZp4QEVAAAmEVABAOgUARUAgE4RUAEA6BQBFQCAThFQAQDoFAEVAIBOEVABAOgUARUAgE7pTUA99/rPq88fvLf6s3+8aOCx735npM3xU/9dfeTTu4dt4vOyTZu+ms7DosQ1HNdieXyaa7SpbdN5WJRx13suzl97y00jx5Om67npPCzKuOs9rtHP3rl/eI3e/+jXRtrkbSddz03nu6w3ATV+wOmFPPXqy4Mf9LH/+vHwfLzQcewrR7818thSU19N52He4rqLN6W49up+GU9zjTa1bToP89Z0veftmto0Xc9N52Hemq73OJZCabSNgbdxwbLpem4632W9CKjxF0D8UOPfdCyCaPqhh/hrY9JfGW37ajoPixDXclxz8aZUvoFNc402tW06D4sw6XrPxft8tBvXpul6bjoPi9B0vcc1WravyzdN13PT+a7rRUCNtF++iOWxeBHir4PysSH91RD/lo8r+2o6D4tUd+01HXO901eTrr10rmzjeqevxl17dz/84IZRzxhBjbbp83W53lcioMbH8YLFXwbxb4gXN/3VsE4vKKul7tprOuZ6p6/GXXvxXn7Rx64aLOUq27je6atx114a+czzTDq3Ttf7SgXUFEpDmgqapa9J52GR6q69tsfGHXe901Xjrr18Cde4NuPOud7pqnHXXoyYliOodVP8dY9fpet9pQJqvs4ijsWLOktfk87DItVde22PjTvueqer6q69mBnLj9W1mXTO9U5X1V17cSzyTNOxSY9fleu9FwE1DWnnx+JNK9ZppM/TkHf6fNyL0NRX03lYpLrreJprtKlt03lYpLrrPZ/qLJWPb7qem87DItVd73VhtO5YaLqem853XS8CaogXMQ15p5JSeSCNczENlE/x52Ua8vZNfTWdh0WpewMLk65R1zt9Ne56n9TG9U5flddySOtPyzJT+ZT/ulzvvQmo8aLFDzp+uLFY/qkfHBs5Hy9CnM9f3FC+oG36mnQeFqXuDSxMukZd7/TVuOt9UhvXO31VXstJBMl0jYZ0f02cW6frvTcBFQCA9SCgAgDQKQIqAACdIqACANApAioAAJ0ioAIA0CkCKgAAnSKgAgDQKQIqAACdIqACANApAioAAJ0ioAIA0CkCKgAAnSKgAgDQKQIqAACdIqACANApAioAAJ3y/0EFlTwL57OsAAAAAElFTkSuQmCC)

*图 1　青松岭观测点的四次气温读数。本文数据为排版示例。*

### 观测记录表

| 时间 | 天气 | 气温 | 与上次相比 |
| :--- | :---: | ---: | ---: |
| 06:00 | 薄雾 | 12.5 °C | — |
| 10:00 | 多云 | 16.0 °C | +3.5 °C |
| 14:00 | 晴 | **21.5 °C** | +5.5 °C |
| 18:00 | 晚霞 | 18.0 °C | −3.5 °C |

> **读表提示**　四次读数的最高值和最低值相差 **9.0 °C**。
>
> 观测之间的气温还可能更高或更低，因此这张表只能说明四个时刻的情况。

---

## 观测手记

### 文字与行内代码

清晨的路牌上还挂着水珠，*雾从松枝间一点点退去*。值班员在记录本上划掉了 ~~小雨~~，改成了 **薄雾**。

**站点编号**　`QSL-01`  
**记录字段**　`observed_at`、`temperature_c`  
**观测地点**　青松岭北坡 · 一号观测台

**加粗**　·　*斜体*　·　***粗斜体***　·　~~删除线~~　·　`行内代码`

这些符号经过转义，会按原样显示。\*普通星号\*、\[方括号\]、\# 井号、A &amp; B。

### 引用与嵌套引用

> 傍晚交班时，别忘了翻到记录本的最后一页。
>
> > 那里夹着一片松针，旁边写着“第一场雾散去的时间，上午九点十分”。

### 有序列表

1. 在观测台读取温度，保留一位小数。
2. 写下观测时间和天气，核对记录顺序。
3. 汇总当天的读数，画出气温曲线。

### 多级列表

- 随身装备
  - 温度计
  - 防水记录本
    - 读数表
    - 交接单
- 备用物品
  - 铅笔和橡皮
  - 备用电池

### 任务清单

在编辑模式下，试着勾选下面的方框。

- [x] 录入四次观测数据
- [x] 核对平均气温
- [ ] 整理傍晚的照片
- [ ] 把记录本交给下一班

---

## 更多代码块

### SQL 查询

从当天的记录中，找出气温最高的一次观测。

```sql
SELECT observed_at, temperature_c
FROM weather_log
WHERE station_id = 'QSL-01'
  AND observed_at >= '2026-10-12 00:00:00'
  AND observed_at <  '2026-10-13 00:00:00'
ORDER BY temperature_c DESC, observed_at ASC
LIMIT 1;
```

### JSON 数据

```json
{
  "station_id": "QSL-01",
  "observed_at": "2026-10-12 14:00:00",
  "temperature_c": 21.5,
  "weather": "晴",
  "verified": true
}
```

### YAML 配置

```yaml
station:
  id: QSL-01
  name: 青松岭
  times:
    - "06:00"
    - "10:00"
    - "14:00"
    - "18:00"
```

### 纯文本与目录树

```
青松岭/
├── 观测手记.md
├── 数据/
│   ├── readings.json
│   └── station.yaml
└── 照片/
    ├── 清晨.jpg
    └── 晚霞.jpg
```

### 其他代码写法

波浪线也能围住多行代码。

~~~shell
echo "青松岭观测站"
echo "记录已归档"
~~~

下面两行使用四个空格缩进。

    06:00    薄雾    12.5 °C
    10:00    多云    16.0 °C

### 原样展示 Markdown

下面用四个反引号包住整段示例，里面的三级标题和 Java 代码围栏都会原样保留。

````markdown
### 第一条观测记录

**清晨**的气温为 `12.5 °C`。

```java
double firstReading = 12.5;
```
````

---

## 大纲层级

这篇文档的标题是一级标题，“大纲层级”是二级标题。试着在左侧折叠这一节，再逐层展开。

### 三级标题 · 青松岭

#### 四级标题 · 北坡

##### 五级标题 · 一号观测台

###### 六级标题 · 温度计

这是最深一层。按 `Ctrl + Shift + L` 可以隐藏或显示整个大纲。

---

## 常用快捷键

| 操作 | 快捷键 |
| :--- | :--- |
| 打开文件 | `Ctrl + O` |
| 保存文件 | `Ctrl + S` |
| 另存为 | `Ctrl + Shift + S` |
| 查找文字 | `Ctrl + F` |
| 切换阅读和编辑 | `Ctrl + /` |
| 在编辑模式下打开链接 | `Ctrl + 单击` |
| 设置标题 | `Ctrl + 1` 至 `Ctrl + 6` |
| 恢复正文 | `Ctrl + 0` |

[回到开头](#轻墨-·-markdown-示例)　·　[查看 Java 代码](#java-代码块)　·　[查看气温曲线](#气温曲线)

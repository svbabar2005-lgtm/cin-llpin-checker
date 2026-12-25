# Verification checklist

Automated: `node --test`

| Check | Do this | Expect |
|---|---|---|
| Brief example | Enter `L17110MH1973PLC019786` | Valid; listed, public, Maharashtra, 1973 |
| Bad prefix | `X17110MH1973PLC019786` | "Prefix (character 1) must be L or U" |
| Bad state | `L17110XX1973PLC019786` | State rule; State segment dashed |
| Future year | `U72900MH2099PTC123456` | "in the future" |
| Old year | `U72900MH1849PTC123456` | "before 1850" |
| Bad category | `L17110MH1973ABC019786` | Lists the accepted codes |
| Letter O for zero | `U7290OMH2015PTC012345` | Industry rule with O/0 hint |
| Length | Delete one character | "Length is 20" |
| LLPIN | `AAB-1234` | Valid LLP; notice that state and year are not encoded |
| LLPIN no hyphen | `AAB1234` | Specific reason and "Use AAB-1234" button |
| Noise | Lower case, leading tab, trailing comma, blank lines | Cleaned; blank lines ignored; line numbers kept |
| Order and counts | Load example | 12 entries, 8 valid, 4 invalid, same order as input |
| Empty | Clear | Friendly empty state, no error |
| Live validation | Type a CIN slowly | Segments fill in; status names the next part |
| Long input | Paste 5,000+ lines | Typing stays usable; 50 per page |
| Mobile | DevTools at 360px width, or a phone | One column, no sideways scroll, large buttons |
| Keyboard | Tab through; Ctrl/⌘+Enter in the box | Visible focus everywhere; focus moves to results |
| Screen reader | Load example with VoiceOver or NVDA | Count announced once; segments read with meaning |
| Reduced motion | Turn on in OS settings | No animation or smooth scroll |
| Offline | Disconnect, reload from disk | Everything works |
| CSV | Download CSV | One row per entry |

Not tested during the build: a real screen reader, a physical phone, Safari and Firefox, and the three hosting services.

For 5,000 lines, run this in a terminal and paste the output:

    node -e "for(let i=0;i<5000;i++)console.log(i%5?'U72900MH2015PTC'+String(i).padStart(6,'0'):'bad')"

import instructionPic from "../assets/instructions.png";
import FetchFoundItems from "../components/FetchItems";
import { useEffect, useRef } from "react";
import { animIn } from "../utils/animText.ts";
import step1 from "../assets/instructions1.png";
import step2 from "../assets/instructions2.png";
import step3 from "../assets/instructions3.png";
import step4 from "../assets/instructions4.png";
import step5 from "../assets/instructions5.png";
import styles from "./Homescreen.module.css";

const steps = [step1, step2, step3, step4, step5];

function Homescreen() {
    const imgRefs = useRef<(HTMLImageElement | null)[]>([]);

    useEffect(() => {
        imgRefs.current.forEach((img, i) => {
            if (img) animIn(img, 700, 0.8, (i * 250) + 150, 5);
        });
    }, []);

    return (
        <div className={styles.parent}>
            <img src={instructionPic} alt="User profile" className={styles.instructionPic}/>
            {steps.map((src, i) => (
                <img
                    key={src}
                    src={src}
                    ref={(el) => { imgRefs.current[i] = el; }}
                    alt={i === 0 ? "How to use R'Lost" : ""}
                    className={styles.instructionPic}
                    style={{ transformOrigin: `${(i + 1) * 100 / 6}% center` }}
                />
            ))}
        <FetchFoundItems />
        </div>
    );
}

export default Homescreen;
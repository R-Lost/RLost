import instructionPic from "../assets/instructions.png";
import FetchFoundItems from "../components/FetchItems";
import styles from "./Homescreen.module.css";

function Homescreen() {
    return (
        <div className={styles.parent}>
            <img src={instructionPic} alt="User profile" className={styles.instructionPic}/>
            <FetchFoundItems />
        </div>
    )
}

export default Homescreen;
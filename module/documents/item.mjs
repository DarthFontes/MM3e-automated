 /**
 * Extend the base Item document to support attributes and groups with a custom template creation dialog.
 * @extends {Item}
 */
export class MM3Item extends Item {
    static async create(data, options = {}) {
        // Replace default image
        if (data.img === undefined) {

            switch(data.type) {
                case "equipement":
                    data.img = "systems/mm3e-automated/assets/icons/equipement.svg";
                    break;

                case "modificateur":
                    data.img = "systems/mm3e-automated/assets/icons/modificateur.svg";
                    break;

                case "pouvoir":
                    data.img = "systems/mm3e-automated/assets/icons/pouvoir.svg";
                    break;

                case "qg":
                    data.img = "systems/mm3e-automated/assets/icons/qg.svg";
                    break;

                case "talent":
                    data.img = "systems/mm3e-automated/assets/icons/talent.svg";
                    break;

                case "vehicule":
                    data.img = "systems/mm3e-automated/assets/icons/vehicule.svg";
                    break;
            }
        }

        return await super.create(data, options);
    }

    prepareDerivedData() {}
}

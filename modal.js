const customerModalElement =
    document.getElementById("customer-modal");

const customerModal =
    M.Modal.init(customerModalElement);

const customerForm =
    document.getElementById("customer-form");

const customerTitle =
    document.getElementById("customer-modal-title");

const customerDocumentId =
    document.getElementById("customer-document-id");

const customerName =
    document.getElementById("customer-name");

const customerGender =
    document.getElementById("customer-gender");

const customerDateOfBirth =
    document.getElementById("customer-date-of-birth");

const customerLevel =
    document.getElementById("customer-level");

const customerActive = 
    document.getElementById("customer-active");

const btnCancelCustomer =
    document.getElementById("btn-cancel-customer");

const btnSaveCustomer =
    document.getElementById("btn-save-customer");

const btnCloseCustomer =
    document.getElementById("btn-close-customer");

let modalMode = "add";

function formatDateForInput(value) {
    let date;

    if (value?.toDate) {
        date = value.toDate();
    } else {
        date = new Date(value);
    }

    if (Number.isNaN(date.getTime())) {
        return "";
    }

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function setCustomerForm(state) {

    customerName.disabled = state;
    customerGender.disabled = state;
    customerDateOfBirth.disabled = state;
    customerLevel.disabled = state;
    customerActive.disabled = state;

    const genderInstance =
        M.FormSelect.getInstance(customerGender);

    const levelInstance =
        M.FormSelect.getInstance(customerLevel);

    if (genderInstance) {
        genderInstance.destroy();
    }

    if (levelInstance) {
        levelInstance.destroy();
    }

    M.FormSelect.init(customerGender);
    M.FormSelect.init(customerLevel);

}

function openCustomerModal(customer = null, mode = "add") {
    modalMode = mode;

    customerForm.reset();

    customerDocumentId.value = "";

    setCustomerForm(false);    

    if (mode === "add") {
        customerTitle.textContent = "Adicionar cliente";

        btnCancelCustomer.style.display = "inline-block";
        btnSaveCustomer.style.display = "inline-block";
        btnCloseCustomer.style.display = "none";

        customerName.value = "";
        customerGender.value = "";
        customerDateOfBirth.value = "";
        customerLevel.value = "";
    }

    if (mode === "edit") {
        customerTitle.textContent = "Editar cliente";

        btnCancelCustomer.style.display = "inline-block";
        btnSaveCustomer.style.display = "inline-block";
        btnCloseCustomer.style.display = "none";

        fillCustomerForm(customer);

    }

    if (mode === "view") {
        customerTitle.textContent = "Visualizar cliente";

        btnCancelCustomer.style.display = "none";
        btnSaveCustomer.style.display = "none";
        btnCloseCustomer.style.display = "inline-block";

        fillCustomerForm(customer);
        setCustomerForm(true);
    }

    M.updateTextFields();
    customerModal.open();
}

function fillCustomerForm(customer) {
    customerDocumentId.value = customer.documentId || "";
    customerName.value = customer.name || "";
    customerGender.value = customer.gender || "";

    if (customer.dateOfBirth) {
        customerDateOfBirth.value =
            formatDateForInput(customer.dateOfBirth);
    }

    customerLevel.value = customer.level || "";
}

async function getNextCustomerId() {

    const counterRef = db
        .collection("counters")
        .doc("customers");

    return await db.runTransaction(async (transaction) => {

        const counterDoc = await transaction.get(counterRef);

        let lastId = 0;

        if (counterDoc.exists) {
            lastId = counterDoc.data().lastId || 0;
        }

        const nextId = lastId + 1;

        transaction.set(
            counterRef,
            {
                lastId: nextId
            },
            {
                merge: true
            }
        );

        return nextId;

    });

}

async function toggleCustomerCheckStatus(customer) {

    const newCheckInStatus =
        !customer.checkIn;

    try {

        await db.collection("customers")
            .doc(customer.documentId)
            .update({
                checkIn: newCheckInStatus,
                updatedAt:
                    firebase.firestore.FieldValue
                        .serverTimestamp()
            });

        customer.checkIn =
            newCheckInStatus;

        renderCustomers(customers);

    } catch (error) {

        console.error(
            "Erro ao alterar estado de check-in:",
            error
        );

        M.toast({
            html:
                "Não foi possível alterar o check-in."
        });
    }
}

btnCancelCustomer.addEventListener("click", () => {
    customerModal.close();
});

btnCloseCustomer.addEventListener("click", () => {
    customerModal.close();
});

customerForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (modalMode === "view") {
        customerModal.close();
        return;
    }

    const name = customerName.value.trim();
    const gender = customerGender.value;
    const dateOfBirth = customerDateOfBirth.value;
    const level = customerLevel.value
    const active = customerActive.checked;

    if (!name || !dateOfBirth) {
        M.toast({
            html: "Preencha todos os campos obrigatórios."
        });

        return;
    }

    try {
        btnSaveCustomer.disabled = true;

        const data = {
            name,
            gender,
            dateOfBirth: firebase.firestore.Timestamp.fromDate(
                new Date(`${dateOfBirth}T12:00:00`)
            ),
            level,
            active
        };

        if (modalMode === "add") {
            const customerId = await getNextCustomerId();

            await db.collection("customers").add({
                ...data,
                customerId,
                checkIn: false,
                active: true,
                createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            });
        }

        if (modalMode === "edit") {
            const documentId = customerDocumentId.value;

            await db.collection("customers")
                .doc(documentId)
                .update({
                    ...data,
                    updatedAt:
                        firebase.firestore.FieldValue.serverTimestamp()
                });
        }

        customerModal.close();

        if (typeof loadCustomers === "function") {
            await loadCustomers();
        }

        M.toast({
            html: modalMode === "add"
                ? "Cliente adicionado."
                : "Cliente atualizado."
        });

    } catch (error) {
        console.error("Erro ao salvar cliente:", error);

        M.toast({
            html: "Não foi possível salvar o cliente."
        });

    } finally {
        btnSaveCustomer.disabled = false;
    }
});